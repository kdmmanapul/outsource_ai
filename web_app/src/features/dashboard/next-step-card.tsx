import { ArrowRight } from "lucide-react";
import {
  nextAcquisitionStep,
  type ProgressInput,
  type NextStep,
} from "./next-step";
export function NextStepCard({
  data,
  onNavigate,
}: {
  data: ProgressInput;
  onNavigate: (target: NextStep["target"], contactId?: string) => void;
}) {
  const step = nextAcquisitionStep(data);
  return (
    <section className="next-step-card" aria-label="Suggested next step">
      <div>
        <small>NEXT STEP</small>
        <h2>{step.title}</h2>
        <p>{step.description}</p>
      </div>
      <button onClick={() => onNavigate(step.target, step.contactId)}>
        {step.label}
        <ArrowRight size={15} />
      </button>
    </section>
  );
}
