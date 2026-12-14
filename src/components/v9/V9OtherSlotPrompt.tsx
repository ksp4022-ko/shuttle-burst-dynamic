import { useEffect, useRef } from "react";
import type { V9RianBinding } from "@/lib/v9-rian-binding";

export function V9OtherSlotPrompt({
  bound,
  other,
  onBind,
  onSkip,
}: {
  bound: V9RianBinding;
  other: V9RianBinding;
  onBind: () => void;
  onSkip: () => void;
}) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const body = ref.current?.closest(".v9-sheet-body");
    if (body) body.scrollTop = 0;
  }, []);
  return (
    <section ref={ref} className="v9-other-slot" aria-label="其他時段綁定提示">
      <strong>已綁定{bound.title}</strong>
      <p>你也參加{other.slotLabel}季打嗎？可以接著綁定，不是季打就按「先不用」。</p>
      <button type="button" className="v9-cta is-blue" onClick={onBind}>
        {other.bindLabel}
      </button>
      <button type="button" className="v9-id-switch" onClick={onSkip}>
        先不用
      </button>
    </section>
  );
}
