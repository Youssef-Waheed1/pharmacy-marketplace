import { AlertIcon, CheckIcon, CloseIcon } from "@/components/Icons";
import { ar } from "@/lib/strings";

export type StepState = "done" | "current" | "todo" | "cancelled";

export interface Step {
  label: string;
  note?: string;
  state: StepState;
}

/** Ordered progress steps. Shows where the user is and what comes next. */
export function Stepper({
  steps,
  vertical = false,
  label,
}: {
  steps: Step[];
  vertical?: boolean;
  label?: string;
}) {
  return (
    <ol className={`stepper${vertical ? " stepper-vertical" : ""}`} aria-label={label}>
      {steps.map((step, index) => (
        <li
          key={`${step.label}-${index}`}
          className={`stepper-item ${step.state}`}
          aria-current={step.state === "current" ? "step" : undefined}
        >
          <span className="step-dot" aria-hidden="true">
            {step.state === "done" ? (
              <CheckIcon />
            ) : step.state === "cancelled" ? (
              <CloseIcon />
            ) : (
              index + 1
            )}
          </span>
          <span className="step-text">
            <span className="step-label">{step.label}</span>
            {step.note && <span className="step-note">{step.note}</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}

export interface CheckItem {
  label: string;
  ok: boolean;
  current?: boolean;
}

/** Condition list: each item says met or missing in text, not color only. */
export function Checklist({ items }: { items: CheckItem[] }) {
  return (
    <ul className="checklist">
      {items.map((item, index) => (
        <li
          key={`${item.label}-${index}`}
          className={`check-item ${item.ok ? "check-ok" : "check-missing"}${
            item.current ? " is-current" : ""
          }`}
        >
          <span className="check-icon" aria-hidden="true">
            {item.ok ? <CheckIcon /> : <AlertIcon />}
          </span>
          <span>
            {item.label}
            <span className="sr-only">
              {" — "}
              {item.ok ? ar.conditionMet : ar.conditionMissing}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** One clear next action with the side that must act. */
export function NextStep({
  who,
  title,
  text,
}: {
  who: string;
  title: string;
  text?: string;
}) {
  return (
    <div className="next-step">
      <span className="next-step-who">{who}</span>
      <div>
        <strong>{title}</strong>
        {text && <p>{text}</p>}
      </div>
    </div>
  );
}
