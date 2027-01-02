import {
  checkRequestAnswers,
  createConsultationRequestSchema,
  type ConsultationForm as FormDefinition,
  type MemberProfileData,
  type OwnRequests,
  type RequestAnswer,
  type RequestAnswers,
  requestSectionTitles,
  visibleQuestions,
} from "@cic/contracts";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { type FormEvent, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useBlocker } from "react-router";
import { Button } from "@/components/atoms/Button";
import { ErrorNotice } from "@/components/molecules/ErrorNotice";
import { SelectField } from "@/components/molecules/FormField";
import { useToast } from "@/components/molecules/Toast";
import { ConfirmDialog } from "@/components/organisms/Dialog";
import { ApiError } from "@/lib/api-client";
import { ACTOR_MISMATCH_MESSAGE, isActorMismatch } from "@/session/private-data";
import { ConsultationQuestion } from "./ConsultationQuestion";
import { ConsultationStepper, consultationSteps } from "./ConsultationStepper";
import { PortalFormHeader } from "./form-header";
import { useSubmitMemberRequest } from "./member-requests-api";

const focusHeading = (node: HTMLHeadingElement | null) => {
  node?.focus();
};

function visibleAnswers(form: FormDefinition, answers: RequestAnswers): RequestAnswers {
  const visible = new Set(visibleQuestions(form, answers).map(({ key }) => key));
  return Object.fromEntries(Object.entries(answers).filter(([key]) => visible.has(key)));
}

function answersMatch(left: RequestAnswer | undefined, right: RequestAnswer | undefined) {
  if (Array.isArray(left)) {
    if (!Array.isArray(right)) return left.length === 0 && right === undefined;
    return left.length === right.length && left.every((answer) => right.includes(answer));
  }
  return left === right;
}

export function ConsultationForm({
  form,
  profile,
  programs,
  onCancel,
  onSaved,
}: {
  form: FormDefinition;
  profile: MemberProfileData;
  programs: OwnRequests["programs"];
  onCancel: () => void;
  onSaved: () => void;
}) {
  const [requestId] = useState(() => crypto.randomUUID());
  const [step, setStep] = useState(0);
  const [program, setProgram] = useState("");
  const [initialProvince] = useState(profile.provinceCode ?? "");
  const [province, setProvince] = useState(initialProvince);
  const [initialAnswers] = useState<RequestAnswers>(() =>
    visibleAnswers(
      form,
      Object.fromEntries(
        form.questions.flatMap(({ key, prefill }) => {
          const value = prefill ? profile[prefill] : null;
          return value ? [[key, value]] : [];
        }),
      ),
    ),
  );
  const [answers, setAnswers] = useState(initialAnswers);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sendError, setSendError] = useState<unknown>(null);
  const submitting = useRef(false);
  /** Formulirnya sengaja ditinggalkan: sudah terkirim, atau pembatalannya sudah dikonfirmasi. */
  const leaving = useRef(false);
  const fields = useRef<HTMLFieldSetElement>(null);
  const [focusRequest, setFocusRequest] = useState(0);
  const send = useSubmitMemberRequest();
  const toast = useToast();
  const client = useQueryClient();
  const setFormHeader = useContext(PortalFormHeader);
  const current = consultationSteps[step - 1];
  const questions = visibleQuestions(form, answers);
  const final = step === consultationSteps.length;
  const dirty =
    program !== "" ||
    province !== initialProvince ||
    form.questions.some(({ key }) => !answersMatch(answers[key], initialAnswers[key]));
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      // Draf akun lama tidak menahan perpindahan saat akun berganti.
      dirty &&
      !leaving.current &&
      send.isCurrent() &&
      currentLocation.pathname !== nextLocation.pathname,
  );

  useLayoutEffect(() => {
    setFormHeader?.(true);
    return () => setFormHeader?.(false);
  }, [setFormHeader]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      // Logout clears the session before redirecting out of the app.
      if (!client.getQueryData(["me"])) return;
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [client, dirty]);

  // Sesudah langkahnya berpindah dan galatnya tergambar, supaya isian yang salah langsung terlihat.
  useEffect(() => {
    if (focusRequest > 0)
      fields.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [focusRequest]);

  function showErrors(problems: Record<string, string>) {
    setErrors(problems);
    if (Object.keys(problems).length > 0) setFocusRequest((count) => count + 1);
  }

  function leave(then: () => void) {
    leaving.current = true;
    then();
  }

  function requestCancel() {
    if (dirty) setConfirmCancel(true);
    else leave(onCancel);
  }

  function change(key: string, answer: RequestAnswer | undefined) {
    setAnswers((previous) => {
      const next = { ...previous };
      if (answer === undefined || answer === "") delete next[key];
      else next[key] = answer;
      return visibleAnswers(form, next);
    });
    // Kuncinya dihapus, bukan dikosongkan: galat kosong akan menyembunyikan teks bantuan.
    setErrors(({ [key]: _fixed, ...others }) => others);
    setSendError(null);
  }

  function goToError(problems: Record<string, string>) {
    const first = questions.find(({ key }) => Object.hasOwn(problems, key));
    if (first) {
      const target = consultationSteps.findIndex(({ sections }) =>
        sections.includes(first.section),
      );
      if (target >= 0) setStep(target + 1);
    }
    showErrors(problems);
  }

  async function next(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    setSendError(null);
    if (!programs.some(({ key }) => key === program)) {
      showErrors({ programKey: "Pilih layanan terlebih dahulu." });
      setStep(0);
      return;
    }
    if (!current) {
      setErrors({});
      setStep(1);
      return;
    }

    const payload = createConsultationRequestSchema.safeParse({
      requestId,
      programKey: program,
      formVersion: form.version,
      answers: visibleAnswers(form, answers),
    });
    if (!payload.success) {
      const fields: Record<string, string> = {};
      for (const issue of payload.error.issues) {
        const key = issue.path[0] === "answers" ? issue.path[1] : undefined;
        if (typeof key === "string") fields[key] ??= "Periksa kembali isian ini.";
      }
      goToError(fields);
      if (!Object.keys(fields).length) setSendError(new Error("Invalid consultation answers"));
      return;
    }

    const problems = checkRequestAnswers(form, payload.data.answers);
    if (!final) {
      const currentProblems: Record<string, string> = {};
      for (const question of questions) {
        const message = problems[question.key];
        if (current.sections.includes(question.section) && message)
          currentProblems[question.key] = message;
      }
      showErrors(currentProblems);
      if (!Object.keys(currentProblems).length) setStep(step + 1);
      return;
    }
    if (Object.keys(problems).length) {
      goToError(problems);
      return;
    }

    submitting.current = true;
    try {
      await send.mutateAsync(payload.data);
      if (send.isCurrent()) leave(onSaved);
    } catch (error) {
      if (isActorMismatch(error)) toast(ACTOR_MISMATCH_MESSAGE, { forAnyOwner: true });
      if (!send.isCurrent()) return;
      if (error instanceof ApiError) goToError(error.fields);
      setSendError(error);
    } finally {
      submitting.current = false;
      send.reset();
    }
  }

  return (
    <form
      noValidate
      autoComplete="off"
      onSubmit={(event) => void next(event)}
      aria-labelledby="consultation-step-title"
      className="mx-auto w-full min-w-0 max-w-5xl"
    >
      <div className="mb-4 rounded-panel border border-line bg-surface p-4 sm:mb-6 sm:px-8">
        <div className="grid gap-2">
          <span className="text-sm font-medium text-ink-soft">
            {current ? `Tahap ${step} dari ${consultationSteps.length}` : "Pemilihan layanan"}
          </span>
          <progress
            aria-label="Posisi tahap formulir"
            max={consultationSteps.length}
            value={step}
            className="h-2 w-full appearance-none overflow-hidden rounded-full bg-line [&::-moz-progress-bar]:rounded-full [&::-moz-progress-bar]:bg-brand [&::-webkit-progress-bar]:bg-line [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-brand"
          />
        </div>
        <ConsultationStepper step={step} />
      </div>
      <div className="rounded-panel border border-line bg-surface shadow-hover">
        <div className="grid gap-5 p-4 sm:gap-7 sm:p-8">
          <h2
            id="consultation-step-title"
            key={step}
            ref={focusHeading}
            tabIndex={-1}
            className="scroll-mt-4 rounded-sm font-display text-xl font-bold text-brand-strong sm:text-2xl"
          >
            {current?.title ?? "Pilih layanan"}
          </h2>
          <fieldset
            ref={fields}
            disabled={send.isPending}
            className="grid min-w-0 gap-5 wrap-anywhere sm:gap-6"
          >
            {!current && (
              <SelectField
                label="Layanan"
                value={program}
                error={errors.programKey}
                required
                choices={[
                  { value: "", label: "Pilih layanan" },
                  ...programs.map(({ key, name }) => ({ value: key, label: name })),
                ]}
                onChange={(event) => {
                  setProgram(event.target.value);
                  setErrors({});
                }}
              />
            )}
            {current?.sections.map((section, index) => (
              <div
                key={section}
                className={index > 0 ? "min-w-0 border-t border-line pt-6" : "min-w-0"}
              >
                {current.sections.length > 1 && (
                  <h3 className="mb-4 font-display text-base font-semibold text-ink sm:text-lg">
                    {requestSectionTitles[section]}
                  </h3>
                )}
                <div className="grid min-w-0 gap-x-6 gap-y-5 md:grid-cols-2">
                  {section === "consent" && (
                    <p className="text-sm text-ink-soft md:col-span-2">
                      Pernyataan nomor 37 menjelaskan batas sesi awal. Persetujuan pemrosesan data
                      pribadi dicatat secara terpisah.
                    </p>
                  )}
                  {questions
                    .filter((question) => question.section === section)
                    .map((question) => (
                      <ConsultationQuestion
                        key={question.key}
                        question={question}
                        answer={answers[question.key]}
                        error={errors[question.key]}
                        onChange={(answer) => change(question.key, answer)}
                        province={province}
                        onProvinceChange={setProvince}
                      />
                    ))}
                </div>
              </div>
            ))}
          </fieldset>
          {Object.values(errors).some(Boolean) && (
            <p role="alert" className="text-danger">
              Periksa isian yang ditandai.
            </p>
          )}
          {sendError != null && <ErrorNotice error={sendError} />}
        </div>
        <div className="flex flex-wrap items-center justify-end gap-4 rounded-b-panel border-t border-line bg-canvas p-4 sm:px-8 sm:py-5">
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center sm:justify-end sm:gap-3">
            <Button
              type="button"
              variant="ghost"
              className="justify-self-start px-2! sm:px-4!"
              disabled={send.isPending}
              onClick={requestCancel}
            >
              Batal
            </Button>
            {step > 0 && (
              <Button
                type="button"
                variant="secondary"
                className="px-3! sm:px-4!"
                disabled={send.isPending}
                onClick={() => {
                  setStep(step - 1);
                  setErrors({});
                  setSendError(null);
                }}
              >
                <ArrowLeft aria-hidden="true" className="size-4" /> Kembali
              </Button>
            )}
            <Button
              type="submit"
              busy={send.isPending}
              className="col-span-2 bg-accent-ink! text-surface! hover:bg-accent-ink/90! sm:col-auto"
            >
              {final ? "Kirim pengajuan" : "Selanjutnya"}
              {final ? (
                <Check aria-hidden="true" className="size-4" />
              ) : (
                <ArrowRight aria-hidden="true" className="size-4" />
              )}
            </Button>
          </div>
        </div>
      </div>
      {(confirmCancel || blocker.state === "blocked") && (
        <ConfirmDialog
          title="Tinggalkan formulir pengajuan?"
          message="Perubahan yang belum dikirim akan hilang jika Anda meninggalkan formulir ini."
          confirmLabel="Buang perubahan"
          busy={false}
          onClose={() => {
            setConfirmCancel(false);
            if (blocker.state === "blocked") blocker.reset();
          }}
          onConfirm={() => {
            if (blocker.state === "blocked") blocker.proceed();
            else leave(onCancel);
          }}
        />
      )}
    </form>
  );
}
