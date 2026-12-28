"""Bounded, provider-independent routing over existing adapters.

No new SDK or key handling. Previously configured provider keys remain opt-in.
Set LEAFGUARD_AI_PROVIDER=offline for strictly local operation.
"""
import math
import os
import time


def external_enabled():
    # An account-restricted prototype never unlocks the unrestricted legacy gateway,
    # even if the free-only flag is accidentally changed. Legacy demo keys fail closed.
    if os.getenv('LEAFGUARD_AI_TEST_ACCOUNTS') or os.getenv('LEAFGUARD_AI_DEMO_CODE') or os.getenv('LEAFGUARD_AI_FREE_ONLY','').lower()=='true':
        return False
    return os.getenv('LEAFGUARD_AI_ENABLED', 'false').strip().lower() in {'1','true','yes'} and os.getenv('LEAFGUARD_AI_PROVIDER','auto').strip().lower() in {'auto','nvidia','gemini'}


def provider_order():
    mode = os.getenv('LEAFGUARD_AI_PROVIDER', 'auto').strip().lower()
    if not external_enabled() or os.getenv('LEAFGUARD_AI_FREE_ONLY','').lower()=='true':
        # Free prototype use is explicitly gated by advisory_selector only.
        return ()
    configured = [name for name, key in [('nvidia','NVIDIA_API_KEY'),('gemini','GEMINI_API_KEY')] if os.getenv(key,'').strip()]
    return tuple(configured if mode=='auto' else [name for name in configured if name==mode])


def budget_seconds():
    try:
        seconds = float(os.getenv('LEAFGUARD_AI_TIMEOUT_SECONDS','22'))
    except ValueError:
        seconds = 22
    return max(.1,min(30,seconds)) if math.isfinite(seconds) else 22


class ProviderGateway:
    def __init__(self,nvidia,gemini):
        self.nvidia=nvidia
        self.gemini=gemini

    def responses(self,prompt,system,*,json_mode=False,max_tokens=800):
        deadline=time.monotonic()+budget_seconds()
        for name in provider_order():
            remaining=deadline-time.monotonic()
            if remaining <= 0:
                break
            # Reserve some time for fallback rather than consume the full budget.
            timeout=min(12,remaining)
            try:
                if name=='nvidia':
                    text,_=self.nvidia(prompt,system,response_format={'type':'json_object'} if json_mode else None,
                                       temperature=.2,max_tokens=max_tokens,timeout=timeout)
                else:
                    text,_=self.gemini(prompt,system,timeout=timeout)
            except Exception:
                # Never log a prompt, provider reply or credential.
                continue
            if isinstance(text,str) and text.strip() and len(text)<=24000:
                yield f'{name}_ai', text.strip()
