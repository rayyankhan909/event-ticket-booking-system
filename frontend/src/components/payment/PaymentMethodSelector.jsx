const DEMO_BANKS = [
  "State Bank of India (SBI)",
  "HDFC Bank",
  "ICICI Bank",
  "Axis Bank",
  "Kotak Mahindra Bank",
];

const QUICK_BANKS = [
  { code: "SBI", label: "State Bank of India (SBI)", dot: "bg-sky-500" },
  { code: "HDFC", label: "HDFC Bank", dot: "bg-rose-600" },
  { code: "ICICI", label: "ICICI Bank", dot: "bg-orange-500" },
  { code: "Axis", label: "Axis Bank", dot: "bg-fuchsia-700" },
];

const WALLET_OPTIONS = [
  { key: "paytm_wallet", label: "Paytm Wallet" },
  { key: "amazon_pay", label: "Amazon Pay" },
  { key: "phonepe_wallet", label: "PhonePe Wallet" },
];

function DemoQrPreview({ transactionId }) {
  // Deterministic non-sensitive SVG pattern preview for the UPI demo box
  const cells = [];
  const seedText = transactionId || "TXNDEMO";
  for (let r = 0; r < 7; r += 1) {
    for (let c = 0; c < 7; c += 1) {
      const code = seedText.charCodeAt((r * 7 + c) % seedText.length);
      const isCorner = (r < 2 && c < 2) || (r < 2 && c > 4) || (r > 4 && c < 2);
      if (isCorner || (code + r * 3 + c * 5) % 2 === 0) {
        cells.push(<rect key={`${r}-${c}`} x={c * 8 + 4} y={r * 8 + 4} width="6" height="6" rx="1" fill="#0f172a" />);
      }
    }
  }
  return (
    <svg
      viewBox="0 0 64 64"
      className="h-20 w-20 rounded-lg border border-slate-200 bg-white p-1"
      aria-label="Demo UPI QR preview"
    >
      {cells}
    </svg>
  );
}

export default function PaymentMethodSelector({
  transactionId,
  selectedMethod,
  onSelectMethod,
  upiId,
  onUpiIdChange,
  cardDetails,
  onCardDetailsChange,
  selectedBank,
  onBankChange,
  selectedWallet,
  onWalletChange,
  termsAccepted,
  onTermsChange,
  submitting,
  onSubmitPayment,
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold text-slate-900 sm:text-lg">Select Payment Method</h2>
        <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 border border-amber-200">
          Demo Inputs Only
        </span>
      </div>

      <div className="space-y-3.5">
        {/* A. UPI */}
        <div
          className={`rounded-xl border transition ${
            selectedMethod === "upi"
              ? "border-2 border-violet-600 bg-violet-50/15"
              : "border-slate-200 bg-white hover:border-slate-300"
          }`}
        >
          <button
            type="button"
            onClick={() => onSelectMethod("upi")}
            aria-expanded={selectedMethod === "upi"}
            className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left"
          >
            <div className="flex items-center gap-2.5">
              <span
                className={`flex h-4 w-4 items-center justify-center rounded-full border ${
                  selectedMethod === "upi" ? "border-violet-600 bg-violet-600" : "border-slate-300"
                }`}
              >
                {selectedMethod === "upi" && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
              </span>
              <span className="text-xs font-bold text-slate-900 sm:text-sm">
                UPI (Google Pay, PhonePe, Paytm, BHIM)
              </span>
            </div>

            <div className="hidden items-center gap-1.5 sm:flex">
              <span className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-bold text-blue-600">
                GPay
              </span>
              <span className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-bold text-purple-700">
                PhonePe
              </span>
              <span className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-bold text-sky-600">
                Paytm
              </span>
              <span className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-bold text-orange-600">
                BHIM
              </span>
            </div>
          </button>

          {selectedMethod === "upi" && (
            <div className="border-t border-slate-100 px-4 pb-4 pt-3">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                <div className="flex items-center gap-3">
                  <DemoQrPreview transactionId={transactionId} />
                  <p className="max-w-[125px] text-xs leading-snug text-slate-600">
                    Scan QR code to preview demo UPI
                  </p>
                </div>

                <span className="hidden text-xs font-medium text-slate-400 sm:inline">or</span>

                <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
                  <input
                    type="text"
                    value={upiId}
                    onChange={(e) => onUpiIdChange(e.target.value)}
                    placeholder="Enter demo UPI ID (e.g., name@upi)"
                    aria-label="Demo UPI ID"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-violet-600 focus:outline-none sm:text-sm"
                  />
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={onSubmitPayment}
                    className="shrink-0 rounded-lg bg-violet-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-violet-700 disabled:opacity-60 sm:text-sm"
                  >
                    {submitting ? "Processing..." : "Verify & Pay"}
                  </button>
                </div>
              </div>
              <p className="mt-2.5 text-[11px] text-slate-500">
                Demo note: UPI ID is used for UI validation only and is never transmitted or stored.
              </p>
            </div>
          )}
        </div>

        {/* B. Debit / Credit Card */}
        <div
          className={`rounded-xl border transition ${
            selectedMethod === "card"
              ? "border-2 border-violet-600 bg-violet-50/15"
              : "border-slate-200 bg-white hover:border-slate-300"
          }`}
        >
          <button
            type="button"
            onClick={() => onSelectMethod("card")}
            aria-expanded={selectedMethod === "card"}
            className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left"
          >
            <div className="flex items-center gap-2.5">
              <span
                className={`flex h-4 w-4 items-center justify-center rounded-full border ${
                  selectedMethod === "card" ? "border-violet-600 bg-violet-600" : "border-slate-300"
                }`}
              >
                {selectedMethod === "card" && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
              </span>
              <span className="text-xs font-bold text-slate-900 sm:text-sm">
                Debit / Credit Card
              </span>
            </div>

            <div className="flex items-center gap-1.5 text-[10px] font-bold">
              <span className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-blue-700">
                VISA
              </span>
              <span className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-rose-600">
                MC
              </span>
              <span className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-indigo-700">
                RuPay
              </span>
            </div>
          </button>

          {selectedMethod === "card" && (
            <div className="border-t border-slate-100 px-4 pb-4 pt-3">
              <div className="grid gap-2.5 sm:grid-cols-12">
                <div className="sm:col-span-5">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={cardDetails.number}
                    onChange={(e) =>
                      onCardDetailsChange({ ...cardDetails, number: e.target.value })
                    }
                    placeholder="Demo Card Number (e.g., 4000 1234 5678 9010)"
                    aria-label="Demo Card Number"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-violet-600 focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <input
                    type="text"
                    value={cardDetails.expiry}
                    onChange={(e) =>
                      onCardDetailsChange({ ...cardDetails, expiry: e.target.value })
                    }
                    placeholder="MM/YY"
                    aria-label="Expiry MM/YY"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-violet-600 focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <input
                    type="password"
                    maxLength={4}
                    value={cardDetails.cvv}
                    onChange={(e) =>
                      onCardDetailsChange({ ...cardDetails, cvv: e.target.value })
                    }
                    placeholder="CVV"
                    aria-label="Demo CVV"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-violet-600 focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-3">
                  <input
                    type="text"
                    value={cardDetails.name}
                    onChange={(e) =>
                      onCardDetailsChange({ ...cardDetails, name: e.target.value })
                    }
                    placeholder="Name on Card"
                    aria-label="Name on Card"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-violet-600 focus:outline-none"
                  />
                </div>
              </div>
              <p className="mt-2.5 text-[11px] text-slate-500">
                Simulated demo card form — card numbers and CVV are never sent to or stored on the server.
              </p>
            </div>
          )}
        </div>

        {/* C. Net Banking */}
        <div
          className={`rounded-xl border transition ${
            selectedMethod === "netbanking"
              ? "border-2 border-violet-600 bg-violet-50/15"
              : "border-slate-200 bg-white hover:border-slate-300"
          }`}
        >
          <button
            type="button"
            onClick={() => onSelectMethod("netbanking")}
            aria-expanded={selectedMethod === "netbanking"}
            className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left"
          >
            <div className="flex items-center gap-2.5">
              <span
                className={`flex h-4 w-4 items-center justify-center rounded-full border ${
                  selectedMethod === "netbanking"
                    ? "border-violet-600 bg-violet-600"
                    : "border-slate-300"
                }`}
              >
                {selectedMethod === "netbanking" && (
                  <span className="h-1.5 w-1.5 rounded-full bg-white" />
                )}
              </span>
              <span className="text-xs font-bold text-slate-900 sm:text-sm">Net Banking</span>
            </div>
            <span className="text-[11px] font-medium text-slate-400">Demo Bank UI</span>
          </button>

          {selectedMethod === "netbanking" && (
            <div className="border-t border-slate-100 px-4 pb-4 pt-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <select
                  aria-label="Select Net Banking"
                  value={selectedBank}
                  onChange={(e) => onBankChange(e.target.value)}
                  className="min-w-[190px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-violet-600 focus:outline-none sm:text-sm"
                >
                  <option value="">Select net Banking</option>
                  {DEMO_BANKS.map((bank) => (
                    <option key={bank} value={bank}>
                      {bank}
                    </option>
                  ))}
                </select>

                <div className="flex flex-wrap gap-1.5">
                  {QUICK_BANKS.map((bank) => {
                    const active = selectedBank === bank.label;
                    return (
                      <button
                        key={bank.code}
                        type="button"
                        onClick={() => onBankChange(bank.label)}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                          active
                            ? "border-violet-600 bg-violet-50 text-violet-800"
                            : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                        }`}
                      >
                        <span className={`h-2 w-2 rounded-full ${bank.dot}`} aria-hidden="true" />
                        {bank.code}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* D. Wallets & Pay Later */}
        <div
          className={`rounded-xl border transition ${
            selectedMethod === "wallet"
              ? "border-2 border-violet-600 bg-violet-50/15"
              : "border-slate-200 bg-white hover:border-slate-300"
          }`}
        >
          <button
            type="button"
            onClick={() => onSelectMethod("wallet")}
            aria-expanded={selectedMethod === "wallet"}
            className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left"
          >
            <div className="flex items-center gap-2.5">
              <span
                className={`flex h-4 w-4 items-center justify-center rounded-full border ${
                  selectedMethod === "wallet"
                    ? "border-violet-600 bg-violet-600"
                    : "border-slate-300"
                }`}
              >
                {selectedMethod === "wallet" && (
                  <span className="h-1.5 w-1.5 rounded-full bg-white" />
                )}
              </span>
              <span className="text-xs font-bold text-slate-900 sm:text-sm">
                Wallets &amp; Pay Later
              </span>
            </div>

            <div className="flex items-center gap-1.5 text-[10px] font-bold">
              <span className="rounded border border-slate-200 bg-white px-2 py-0.5 text-sky-600">
                Paytm
              </span>
              <span className="rounded border border-slate-200 bg-white px-2 py-0.5 text-amber-700">
                Amazon Pay
              </span>
              <span className="rounded border border-slate-200 bg-white px-2 py-0.5 text-purple-700">
                PhonePe
              </span>
            </div>
          </button>

          {selectedMethod === "wallet" && (
            <div className="border-t border-slate-100 px-4 pb-4 pt-3">
              <div className="flex flex-wrap gap-2">
                {WALLET_OPTIONS.map((wallet) => {
                  const active = selectedWallet === wallet.key;
                  return (
                    <button
                      key={wallet.key}
                      type="button"
                      onClick={() => onWalletChange(wallet.key)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                        active
                          ? "border-violet-600 bg-violet-600 text-white"
                          : "border-slate-200 bg-white text-slate-700 hover:border-violet-300"
                      }`}
                    >
                      {wallet.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Terms acceptance */}
      <label className="mt-5 flex cursor-pointer items-center gap-2.5 text-xs text-slate-600">
        <input
          type="checkbox"
          checked={termsAccepted}
          onChange={(e) => onTermsChange(e.target.checked)}
          className="h-4 w-4 rounded border-slate-300 text-violet-600 focus:ring-violet-500"
        />
        <span>
          I agree to the{" "}
          <span className="font-semibold text-violet-700 underline">Terms &amp; Conditions</span> and{" "}
          <span className="font-semibold text-violet-700 underline">Demo Checkout Policy</span>
        </span>
      </label>
    </div>
  );
}
