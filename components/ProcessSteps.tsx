import Link from "next/link";
import { StepCard } from "@/components/StepCard";

// The intended screening flow, shared by the landing and how-it-works pages.
export function ProcessSteps() {
  return (
    <>
      <p className="mx-auto mt-4 max-w-2xl text-center text-sm text-slate-600">
        This is the flow we are building. The cough model and the WhatsApp connection are not live
        yet.{" "}
        <Link href="/docs#current-status" className="font-semibold text-pulmo-blue underline">
          See what works today
        </Link>
        .
      </p>
      <div className="mt-12 grid gap-10 md:grid-cols-3 lg:grid-cols-6">
        <StepCard number={1} icon="●" title="Record" body="A caregiver sends a 30-second cough recording on WhatsApp." accent="blue" />
        <StepCard number={2} icon="≋" title="Check breathing" body="Breathing rate is measured from the recording." accent="medium" />
        <StepCard number={3} icon="⌖" title="Analyse the cough" body="A cough model suggests one of six classes." accent="green" />
        <StepCard number={4} icon="◆" title="Decide severity" body="Fixed rules set the severity. No AI-written advice." accent="deep" />
        <StepCard number={5} icon="◫" title="Look up guidance" body="Matching WHO IMCI passages are recorded." accent="blue" />
        <StepCard number={6} icon="◐" title="Guide and refer" body="The caregiver gets Bangla guidance. Severe cases go to a health worker." accent="green" />
      </div>
    </>
  );
}
