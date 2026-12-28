import { useEffect, useRef } from "react";

const PHOTO = "/assets/field-specimen.webp";
// This contour is traced around the existing 1200×900 botanical specimen.
// It is used as a texture alpha mask, not drawn as an icon or substitute leaf.
const CONTOUR = [
  [0,900],[0,833],[25,798],[34,756],[13,695],[48,720],[59,751],[70,708],
  [106,637],[153,603],[198,570],[202,540],[230,509],[262,493],[291,467],
  [315,452],[307,415],[289,401],[286,382],[263,378],[246,366],[227,365],
  [205,355],[201,345],[220,302],[233,284],[246,260],[269,254],[278,277],
  [287,295],[313,301],[335,329],[348,372],[345,406],[333,439],[356,428],
  [368,411],[356,389],[356,365],[368,350],[355,320],[358,284],[373,263],
  [365,238],[382,219],[412,206],[432,191],[447,183],[466,194],[480,171],
  [498,169],[515,146],[536,124],[560,103],[576,100],[585,134],[586,173],
  [598,211],[618,166],[651,126],[678,111],[701,82],[731,39],[762,25],
  [767,36],[761,60],[754,85],[753,104],[780,89],[799,78],[822,55],
  [838,52],[847,74],[866,67],[887,70],[908,65],[938,63],[959,69],
  [985,66],[1004,76],[1029,85],[1060,96],[1081,109],[1101,116],[1134,130],
  [1168,141],[1174,149],[1166,160],[1145,159],[1117,171],[1096,181],
  [1068,190],[1056,210],[1041,228],[1021,244],[984,253],[966,263],
  [990,270],[1007,283],[1002,299],[987,316],[975,329],[975,345],[950,356],
  [922,367],[901,370],[881,374],[852,378],[829,389],[836,405],[859,424],
  [879,444],[891,465],[891,474],[856,481],[838,489],[816,496],[811,512],
  [787,526],[751,531],[724,535],[687,544],[676,554],[699,566],[728,586],
  [753,613],[774,637],[795,668],[797,676],[764,673],[732,650],[706,641],
  [686,649],[662,647],[642,657],[632,685],[634,719],[624,754],[616,792],
  [616,827],[613,867],[603,871],[580,850],[551,831],[526,815],[501,807],
  [478,791],[458,771],[440,760],[423,741],[409,723],[387,711],[375,692],
  [358,691],[343,668],[328,640],[324,620],[326,590],[344,564],
  [325,558],[299,565],[272,582],[243,599],[212,624],[177,655],[147,690],
  [124,727],[102,772],[91,813],[87,852],[83,900],
];
const CLIP = `polygon(${CONTOUR.map(([x,y]) => `${(x / 12).toFixed(2)}% ${(y / 9).toFixed(2)}%`).join(",")})`;
const REVEAL_MS = 1500;

const VERT = `
  attribute vec2 a_uv;
  uniform mediump float u_time;
  varying mediump vec2 v_uv;
  varying mediump float v_light;
  vec3 surface(vec2 uv, float curl) {
    float x = (uv.x - .5) * 2.0;
    float y = (.5 - uv.y) * 1.5;
    float along = clamp(.66 * uv.x + .34 * (1.0 - uv.y), 0.0, 1.0);
    float across = uv.y + .47 * uv.x - .72;
    float bow = .20 * sin(along * 3.14159);
    // The blade folds naturally along its diagonal midrib, then gently flattens.
    float z = bow + curl * (2.4 * across * across + .45 * along * along);
    return vec3(x, y, z);
  }
  vec3 rotate(vec3 p, float yaw, float pitch, float roll) {
    p = vec3(cos(yaw)*p.x + sin(yaw)*p.z, p.y, -sin(yaw)*p.x + cos(yaw)*p.z);
    p = vec3(p.x, cos(pitch)*p.y - sin(pitch)*p.z, sin(pitch)*p.y + cos(pitch)*p.z);
    p = vec3(cos(roll)*p.x - sin(roll)*p.y, sin(roll)*p.x + cos(roll)*p.y, p.z);
    return p;
  }
  void main() {
    // Gravity accelerates the descent, air resistance eases the landing;
    // diminishing flutter rolls the blade about its midrib during the fall.
    float t = smoothstep(0.0,.88,u_time);
    float flutter = sin(u_time*9.0) * (1.0-t);
    float curl = mix(.62, .06, t) + .09*flutter;
    float yaw = mix(.85, .08, t) + .24*flutter;
    float pitch = mix(-.38, -.07, t) + .17*flutter;
    float roll = mix(.21, .015, t) - .13*flutter;
    vec3 p = rotate(surface(a_uv, curl), yaw, pitch, roll);
    vec3 dx = rotate(surface(a_uv+vec2(.003, 0.0),curl),yaw,pitch,roll)-p;
    vec3 dy = rotate(surface(a_uv+vec2(0.0,.003),curl),yaw,pitch,roll)-p;
    vec3 normal = normalize(cross(dy, dx));
    // A moving light across the photographed lamina makes the curvature legible.
    v_light = .72 + .31 * max(0.0, dot(normal, normalize(vec3(-.45,.70,1.0))));
    float perspective = 3.5 / (3.5 - p.z);
    vec2 pos = vec2(.88 * p.x, 1.18 * p.y) * perspective;
    float fall = u_time;
    float gravity = smoothstep(0.0,.86,fall);
    float landing = sin(3.14159*clamp((u_time-.86)/.14,0.0,1.0))*.035;
    pos.y += mix(1.90, .02, gravity) - landing;
    pos.x += mix(-.09, -.015, t) + .075*flutter;
    gl_Position = vec4(pos, -p.z * .1, 1.0);
    v_uv = a_uv;
  }`;
const FRAG = `
  precision mediump float;
  uniform sampler2D u_photo;
  uniform mediump float u_time;
  varying mediump vec2 v_uv;
  varying mediump float v_light;
  void main() {
    vec4 col = texture2D(u_photo, v_uv);
    if (col.a < .015) discard;
    gl_FragColor = vec4(col.rgb * v_light, col.a * smoothstep(0.0,.20,u_time));
  }`;

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    throw new Error("Leaf shader unavailable");
  }
  return shader;
}

// An actual indexed triangular mesh, textured with the alpha-masked botanical
// photograph. Curvature, rotation, perspective and light are rendered on the
// GPU for this short intro; no external library, video or perpetual animation.
function mesh() {
  const cols = 32, rows = 32, uv = [], indices = [];
  for (let y=0; y<=rows; y++) for (let x=0; x<=cols; x++) uv.push(x/cols,y/rows);
  for (let y=0; y<rows; y++) for (let x=0; x<cols; x++) {
    const i = y*(cols+1)+x;
    indices.push(i,i+cols+1,i+1,i+1,i+cols+1,i+cols+2);
  }
  return { uv: new Float32Array(uv), indices: new Uint16Array(indices) };
}

function texturedLeaf(photo) {
  const texture = document.createElement("canvas");
  texture.width = 1200; texture.height = 900;
  const ctx = texture.getContext("2d");
  if (!ctx) throw new Error("Leaf texture unavailable");
  ctx.beginPath();
  CONTOUR.forEach(([x,y], index) => index ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
  ctx.closePath();
  ctx.clip();
  ctx.drawImage(photo,0,0,texture.width,texture.height);
  return texture;
}

export default function LeafReveal({ enabled = true }) {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!enabled || !canvas) return;
    let gl = null, raf = 0, disposed = false, rendered = false;
    let program, vertex, fragment, coords, elements, texture, indexCount, time;
    const started = performance.now();
    const photo = new Image();
    const hideCanvas = () => { canvas.dataset.rendered = "false"; rendered = false; cancelAnimationFrame(raf); };
    const release = () => {
      if (!gl) return;
      if (texture) gl.deleteTexture(texture);
      if (coords) gl.deleteBuffer(coords);
      if (elements) gl.deleteBuffer(elements);
      if (program) gl.deleteProgram(program);
      if (vertex) gl.deleteShader(vertex);
      if (fragment) gl.deleteShader(fragment);
    };
    const draw = (now) => {
      if (disposed || !gl || !program || gl.isContextLost()) return;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const scale = Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(900000/(rect.width*rect.height)));
      const width = Math.max(1,Math.round(rect.width*scale)), height = Math.max(1,Math.round(rect.height*scale));
      if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
      gl.viewport(0,0,width,height); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(program);
      const progress = Math.max(0, Math.min(1,(now-started)/REVEAL_MS));
      gl.uniform1f(time,progress);
      gl.drawElements(gl.TRIANGLES,indexCount,gl.UNSIGNED_SHORT,0);
      if (!rendered) { canvas.dataset.rendered = "true"; rendered = true; }
      if (progress < 1) raf = requestAnimationFrame(draw);
    };
    const resize = () => {
      if (rendered && performance.now() - started >= REVEAL_MS) draw(performance.now());
    };
    photo.onload = () => {
      if (disposed) return;
      try {
        gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: false, antialias: true, preserveDrawingBuffer: true, powerPreference: "low-power" });
        if (!gl) return;
        vertex = compile(gl,gl.VERTEX_SHADER,VERT); fragment = compile(gl,gl.FRAGMENT_SHADER,FRAG);
        program = gl.createProgram(); gl.attachShader(program,vertex); gl.attachShader(program,fragment); gl.linkProgram(program);
        if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error("Leaf renderer unavailable");
        gl.useProgram(program);
        const data = mesh(); indexCount = data.indices.length;
        coords = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,coords); gl.bufferData(gl.ARRAY_BUFFER,data.uv,gl.STATIC_DRAW);
        const location = gl.getAttribLocation(program,"a_uv"); gl.enableVertexAttribArray(location); gl.vertexAttribPointer(location,2,gl.FLOAT,false,0,0);
        elements = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,elements); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,data.indices,gl.STATIC_DRAW);
        texture = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,texture);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,texturedLeaf(photo));
        gl.uniform1i(gl.getUniformLocation(program,"u_photo"),0); time = gl.getUniformLocation(program,"u_time");
        gl.clearColor(0,0,0,0); gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
        raf = requestAnimationFrame(draw);
      } catch {
        hideCanvas(); release();
      }
    };
    canvas.addEventListener("webglcontextlost",hideCanvas);
    window.addEventListener("resize",resize);
    photo.src = PHOTO;
    return () => {
      disposed=true; cancelAnimationFrame(raf); photo.onload=null;
      window.removeEventListener("resize",resize); canvas.removeEventListener("webglcontextlost",hideCanvas);
      hideCanvas(); release();
    };
  }, [enabled]);

  return <div className="lg-intro-figure" aria-hidden="true">
    <canvas className="lg-intro-leaf-canvas" ref={ref} data-rendered="false" />
    <img src={PHOTO} alt="" className="lg-intro-leaf-fallback" style={{clipPath:CLIP}} fetchPriority="high" decoding="async" draggable={false}/>
  </div>;
}
