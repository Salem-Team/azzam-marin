"use client";

import { useState } from "react";

import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { ta2 } from "@/i18n/annex02";
import {
  approveRequest,
  createApprovalRule,
  EMPTY_APPROVAL_RULE_FORM,
  useApprovalRequests,
  useApprovalRules,
} from "@/lib/approvals-store";
import { useLocale } from "@/providers/locale-provider";
import type { ApprovalRuleFormValues } from "@/types/approval-workflow";

const inputClass =
  "am-focus-ring w-full rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px]";

function ApprovalsInner() {
  const { locale } = useLocale();
  const toast = useToast();
  const rules = useApprovalRules();
  const requests = useApprovalRequests();
  const pending = requests.filter((r) => r.status === "pending_approval");
  const [form, setForm] = useState<ApprovalRuleFormValues>({
    ...EMPTY_APPROVAL_RULE_FORM,
  });

  function submitRule() {
    try {
      createApprovalRule(form);
      setForm({ ...EMPTY_APPROVAL_RULE_FORM });
      toast.push(locale === "ar" ? "قاعدة مضافة" : "Rule added");
    } catch (e) {
      toast.push(e instanceof Error ? e.message : "error");
    }
  }

  return (
    <PageFrame className="am-page--flow gap-3">
      <div>
        <h1 className="am-text-page-title">{ta2(locale, "annex02.apw.title")}</h1>
        <p className="mt-1 max-w-3xl text-[12px] text-[var(--am-text-secondary)]">
          {ta2(locale, "annex02.apw.hint")}
        </p>
        <p className="mt-1 max-w-3xl text-[11px] text-[var(--am-status-warning)]">
          {ta2(locale, "annex02.apw.feHonesty")}
        </p>
      </div>

      <PageSurface fill={false} className="p-4 md:p-5">
        <h2 className="text-[13px] font-semibold">{ta2(locale, "annex02.apw.createRule")}</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="flex flex-col gap-1 text-[12px]">
            {ta2(locale, "annex02.apw.ruleCode")}
            <input
              className={inputClass}
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
            />
          </label>
          <label className="flex flex-col gap-1 text-[12px]">
            {ta2(locale, "annex02.apw.threshold")}
            <input
              type="number"
              className={inputClass}
              dir="ltr"
              value={form.threshold ?? ""}
              onChange={(e) =>
                setForm({
                  ...form,
                  threshold: e.target.value ? Number(e.target.value) : null,
                })
              }
            />
          </label>
        </div>
        <button
          type="button"
          className="am-btn am-btn--primary am-focus-ring mt-4"
          onClick={submitRule}
        >
          {ta2(locale, "annex02.apw.createRule")}
        </button>
      </PageSurface>

      <PageSurface fill={false} className="p-4 md:p-5">
        <h2 className="text-[13px] font-semibold">{ta2(locale, "annex02.apw.pending")}</h2>
        {pending.length === 0 ? (
          <p className="mt-2 text-[13px] text-[var(--am-text-secondary)]">—</p>
        ) : (
          <ul className="mt-2 flex flex-col gap-2">
            {pending.map((r) => (
              <li
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] px-3 py-2 text-[12px]"
              >
                <span dir="ltr">
                  {r.operationType} · {r.entityId}
                </span>
                <button
                  type="button"
                  className="am-btn am-btn--secondary am-focus-ring"
                  onClick={() => {
                    approveRequest(r.id);
                    toast.push(locale === "ar" ? "موافقة" : "Approved");
                  }}
                >
                  {locale === "ar" ? "موافقة" : "Approve"}
                </button>
              </li>
            ))}
          </ul>
        )}
      </PageSurface>

      <PageSurface fill={false} className="p-4 md:p-5">
        {rules.length === 0 ? (
          <p className="text-[13px] text-[var(--am-text-secondary)]">
            {ta2(locale, "annex02.apw.empty")}
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {rules.map((r) => (
              <li
                key={r.id}
                className="rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] px-3 py-2 text-[13px]"
              >
                <span dir="ltr" className="font-medium">
                  {r.code}
                </span>
                <span className="mx-2 text-[var(--am-text-tertiary)]">·</span>
                <span dir="ltr">{r.operationType}</span>
                {r.threshold != null ? (
                  <span className="ms-2" dir="ltr">
                    ≥ {r.threshold}
                  </span>
                ) : null}
                <span className="ms-2 text-[12px] text-[var(--am-text-secondary)]">
                  {ta2(locale, "annex02.apw.status")}: {r.status}
                </span>
              </li>
            ))}
          </ul>
        )}
      </PageSurface>
    </PageFrame>
  );
}

export function ApprovalsWorkspace() {
  return (
    <ToastProvider>
      <ApprovalsInner />
    </ToastProvider>
  );
}