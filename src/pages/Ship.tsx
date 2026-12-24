import { Link } from "react-router-dom";
import { Rocket } from "lucide-react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { QuickShipForm } from "@/components/QuickShipForm";

export default function Ship() {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Header onSubmitClick={() => {}} />

      <main className="flex-1">
        <div className="mx-auto flex w-full max-w-2xl flex-col px-4 sm:px-6 py-10 sm:py-12">
          <Link
            to="/"
            className="inline-flex w-fit items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            ← Back to home
          </Link>

          <div className="mt-8 sm:mt-10">
            <div className="mb-5 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
              <Rocket className="h-6 w-6" aria-hidden />
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              3 fields. Ship in 30 seconds.
            </h1>
            <p className="mt-2 text-muted-foreground">
              Free · No account needed · Name, description & contact (email or SNS)
            </p>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">
              We recommend starting with just these 3 fields to get live fast. You can add or
              update your URL, maker name, and full details later (we&apos;ll follow up via your
              contact).
            </p>

            <div className="mt-8">
              <QuickShipForm />
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
