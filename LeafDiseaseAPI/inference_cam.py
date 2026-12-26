"""Reuse the Keras activation tape for true Grad-CAM without a second forward."""

class DeferredGradcam:
    def __init__(self, tf, tape, activation, class_channel):
        self.tf = tf
        self.tape = tape
        self.activation = activation
        self.class_channel = class_channel

    def evaluate(self):
        tf = self.tf
        tape, self.tape = self.tape, None
        if tape is None:
            raise ValueError("Grad-CAM tape was already consumed")
        grads = tape.gradient(self.class_channel, self.activation)
        if grads is None:
            raise ValueError("Gradient unavailable")
        pooled = tf.reduce_mean(grads, axis=(0, 1, 2))
        heat = tf.squeeze(self.activation[0] @ pooled[..., tf.newaxis])
        heat = tf.maximum(heat, 0)
        heat = tf.math.divide_no_nan(heat, tf.reduce_max(heat))
        tf.debugging.assert_all_finite(heat, "Non-finite Grad-CAM output")
        return heat.numpy()


def forward_with_tape(tf, graph, batch):
    # Retained only until this HTTP scan finishes or is rejected. No global
    # per-image cache. Gradient work runs later under the same deadline.
    with tf.GradientTape() as tape:
        activations, probabilities, embedding = graph(batch, training=False)
        winner = tf.argmax(probabilities[0])
        class_channel = probabilities[:, winner]
    return probabilities.numpy(), DeferredGradcam(tf, tape, activations, class_channel), embedding.numpy()
