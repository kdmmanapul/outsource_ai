"use client";
import { useId } from "react";
import {
  deskAmount,
  moneyInputValue,
  proposalDefaultsSchema,
  type DeskProposalDefaults,
} from "@outreach/core";
import s from "./proposal-defaults.module.css";

export function readProposalFields(data: FormData): DeskProposalDefaults {
  return proposalDefaultsSchema.parse({
    scope: String(data.get("scope") ?? ""),
    exclusions: String(data.get("exclusions") ?? ""),
    priceMinor: deskAmount(String(data.get("price") ?? "")),
    depositPercent: Number(data.get("depositPercent")),
    timelineDays: Number(data.get("timelineDays")),
    paymentTerms: String(data.get("paymentTerms") ?? ""),
  });
}
export function ProposalFields({ values }: { values: DeskProposalDefaults }) {
  const prefix = useId();
  return (
    <div className={s.fields}>
      <label htmlFor={`${prefix}-scope`}>Scope & revision allowance</label>
      <textarea
        id={`${prefix}-scope`}
        name="scope"
        minLength={10}
        maxLength={6000}
        required
        rows={4}
        defaultValue={values.scope}
      />
      <label htmlFor={`${prefix}-exclusions`}>Exclusions</label>
      <textarea
        id={`${prefix}-exclusions`}
        name="exclusions"
        maxLength={3000}
        rows={3}
        defaultValue={values.exclusions}
      />
      <div className={s.grid}>
        <label>
          Project total · USD
          <input
            name="price"
            inputMode="decimal"
            required
            defaultValue={moneyInputValue(values.priceMinor)}
          />
        </label>
        <label>
          Starting payment · %
          <input
            name="depositPercent"
            type="number"
            min={1}
            max={100}
            required
            defaultValue={values.depositPercent}
          />
        </label>
        <label>
          Delivery · calendar days
          <input
            name="timelineDays"
            type="number"
            min={1}
            max={365}
            required
            defaultValue={values.timelineDays}
          />
        </label>
      </div>
      <label htmlFor={`${prefix}-terms`}>Payment terms</label>
      <textarea
        id={`${prefix}-terms`}
        name="paymentTerms"
        minLength={10}
        maxLength={3000}
        required
        rows={3}
        defaultValue={values.paymentTerms}
      />
    </div>
  );
}
