/** People and laws use different words for the same thing. Each match adds the legal wording to the question. */
const SAME: [RegExp, string][] = [
  [
    /\b(overbook\w*|bumped|turned (me|us) away|not let (me|us) on|left (me|us) behind)\b/i,
    "denied boarding against their will",
  ],
  [
    /\b(chang\w+ my mind|don'?t (like|want)|send (it )?back|return (it|something))\b/i,
    "right of withdrawal from a distance contract",
  ],
  [
    /\b(got in|arriv\w+|reach\w+|land\w+)\b.*\b(late|behind|hours)\b|\bhours late\b/i,
    "delay on arrival at final destination",
  ],
  [
    /\b(moved|told|two days|week before|short notice)\b.*\b(trip|flight|fly)\b|\b(trip|flight)\b.*\b(moved|told)\b/i,
    "informed of the cancellation before the scheduled time of departure",
  ],
  [/\b(hotel|room|overnight|meals?|feed|food while)\b/i, "right to care meals hotel accommodation"],
  [
    /\b(weather|storm|mechanical|technical|fault with the plane|excuse|off the hook)\b/i,
    "extraordinary circumstances technical problem",
  ],
  [/\bvouchers?|travel credit\b/i, "travel vouchers reimbursed in cash"],
  [
    /\b(broke|broken|died|stopped working|faulty|defective|second year)\b/i,
    "lack of conformity defective goods liability of the seller two years",
  ],
  [/\b(fix|repair|new one|replace)\b/i, "repair or replacement of the goods"],
  [/\b(prove|proof)\b.*\b(fault|broken)\w*\b/i, "burden of proof presumed to have existed at the time of delivery"],
  [
    /\b(owes?|unpaid|paying|pays?)\b.*\b(invoice|bill|small company|client)\b|\b(invoice|client)\b.*\b(late|unpaid)\b/i,
    "interest for late payment creditor recovery costs",
  ],
  [/\b(cash machine|atm)\b/i, "Automated Teller Machine cash not dispensed"],
  [/\bfriend\b.*\b(never|not) got\b|\btransfer failed\b/i, "beneficiary account not credited"],
  [/\bcard swipe\b|\bdeclined\b/i, "Point of Sale account debited confirmation not received at merchant"],
  [/\bwithout (me|my) (complain\w+|asking)\b/i, "suo moto without waiting for a complaint or claim"],
  [
    /\b(stolen|lost|hacked|strange|fraud\w*|someone used)\b/i,
    "unauthorised electronic transaction liability of the consumer reporting to the bank",
  ],
  [/\b(how soon|next day|days? later|report\w*|tell\w*|told)\b.*\bbank\b/i, "time taken to report within working days"],
  [/\bput\b.*\bback\b/i, "reversal timeline credit shadow reversal"],
  [/\b(ignores?|complain|where do i)\b/i, "grievance redressal Ombudsman register a complaint"],
  [/\bwrong charge|never delivered|dispute\b/i, "billing error notice"],
  [/\b(look into|investigat\w*)\b/i, "error resolution investigation complete within days"],
  [/\bbag(s|gage)?\b/i, "checked bag significantly delayed fee refund"],
  [/\b(shipped|parcel|posted to me|never sent)\b/i, "ship merchandise shipping date"],
];
export const inLegalWords = (q: string) => [q, ...SAME.flatMap(([re, legal]) => (re.test(q) ? legal : []))].join(". ");
