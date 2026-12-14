import { thrownErrorMessage } from "../errors/translatable.ts";
import { MessageId, type ProviderSaveFeedbackResult } from "@t3tools/contracts";

import {
  isAtomCommandInterrupted,
  squashAtomCommandFailure,
  type AtomCommandResult,
} from "./runtime.ts";
import { mFallback, msg } from "gt-i18n";
import type { M } from "gt-i18n";

type CodexFeedbackSubmissionDetails = {
  readonly id: MessageId;
  readonly command: string;
  readonly createdAt: string;
};

export type CodexFeedbackSubmission = CodexFeedbackSubmissionDetails &
  (
    | { readonly status: "saving" | "interrupted" }
    | { readonly status: "saved"; readonly feedbackId: string }
    | { readonly status: "failed"; readonly errorMessage: string }
  );

export function parseCodexFeedbackCommand(text: string): { readonly reason?: string } | null {
  const match = /^\/feedback(?:\s+([\s\S]*))?$/iu.exec(text.trim());
  if (!match) {
    return null;
  }
  const reason = match[1]?.trim();
  return reason ? { reason } : {};
}

export function codexFeedbackNotice(submission: CodexFeedbackSubmission, resolve: M = mFallback) {
  switch (submission.status) {
    case "interrupted":
      return null;
    case "saving":
      return { title: resolve(msg("Saving feedback locally...")), description: undefined };
    case "saved":
      return {
        title: resolve(msg("Feedback saved locally")),
        description: resolve(msg`Feedback ID: ${{ feedbackId: submission.feedbackId }}`),
      };
    case "failed":
      return {
        title: resolve(msg("Could not save feedback locally")),
        description: submission.errorMessage,
      };
  }
}

export interface LocalChatMessage {
  readonly id: MessageId;
  readonly role: "user" | "assistant";
  readonly text: string;
  readonly turnId: null;
  readonly streaming: boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export function codexFeedbackMessage(
  submission: CodexFeedbackSubmission,
  role: "user" | "assistant" = "user",
  resolve: M = mFallback,
): LocalChatMessage {
  const text =
    role === "user"
      ? submission.command
      : submission.status === "saved"
        ? resolve(
            msg`Feedback saved locally.

Feedback ID: \`${{ feedbackId: submission.feedbackId }}\``,
          )
        : submission.status === "failed"
          ? resolve(
              msg`Could not save feedback locally.

${{ errorMessage: submission.errorMessage }}`,
            )
          : resolve(msg("Saving feedback locally..."));

  return {
    id: role === "user" ? submission.id : MessageId.make(`${submission.id}:feedback`),
    role,
    text,
    turnId: null,
    streaming: false,
    createdAt: submission.createdAt,
    updatedAt: submission.createdAt,
  };
}

export async function submitCodexFeedback<E>(
  input: {
    readonly submission: CodexFeedbackSubmissionDetails;
    readonly clearDraft: () => void;
    readonly onUpdate: (submission: CodexFeedbackSubmission) => void;
    readonly save: () => Promise<AtomCommandResult<ProviderSaveFeedbackResult, E>>;
  },
  resolve: M = mFallback,
): Promise<AtomCommandResult<ProviderSaveFeedbackResult, E>> {
  input.onUpdate({ ...input.submission, status: "saving" });
  input.clearDraft();

  const result = await input.save();
  if (result._tag === "Success") {
    input.onUpdate({
      ...input.submission,
      status: "saved",
      feedbackId: result.value.feedbackId,
    });
  } else if (isAtomCommandInterrupted(result)) {
    input.onUpdate({ ...input.submission, status: "interrupted" });
  } else {
    const error = squashAtomCommandFailure(result);
    input.onUpdate({
      ...input.submission,
      status: "failed",
      errorMessage:
        error instanceof Error
          ? (thrownErrorMessage(error, resolve) ?? error.message)
          : resolve(msg("An error occurred.")),
    });
  }

  return result;
}
