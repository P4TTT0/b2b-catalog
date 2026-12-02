import { RecoverForm } from "./RecoverForm";

export default function RecoverPage() {
  return (
    <main className="page-width my-auto pt-24">
      <section className="mx-auto flex w-full max-w-md flex-col gap-4 rounded-lg border-2 bg-white p-6 shadow-hard sm:p-8">
        <RecoverForm />
      </section>
    </main>
  );
}
