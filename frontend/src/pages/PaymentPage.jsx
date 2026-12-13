import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { extractErrorMessage } from "../api/axiosClient";
import { paymentsApi } from "../api/paymentsApi";
import LoadingSpinner from "../components/LoadingSpinner";
import StatusBanner from "../components/StatusBanner";
import BookingSummaryCard from "../components/payment/BookingSummaryCard";
import PaymentConfirmationView from "../components/payment/PaymentConfirmationView";
import PaymentMethodSelector from "../components/payment/PaymentMethodSelector";
import PaymentProgressHeader from "../components/payment/PaymentProgressHeader";

export default function PaymentPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const txnParam = searchParams.get("txn");
  const eventIdParam = Number(searchParams.get("eventId"));
  const ticketsParam = Number(searchParams.get("tickets"));
  const seatIdsParam = searchParams.get("seatIds");

  const [payment, setPayment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [selectedMethod, setSelectedMethod] = useState("upi");
  const [upiId, setUpiId] = useState("");
  const [cardDetails, setCardDetails] = useState({
    number: "",
    expiry: "",
    cvv: "",
    name: "",
  });
  const [selectedBank, setSelectedBank] = useState("");
  const [selectedWallet, setSelectedWallet] = useState("paytm_wallet");
  const [termsAccepted, setTermsAccepted] = useState(true);

  const initiatedKeyRef = useRef("");
  const loadedTxnRef = useRef("");
  const confirmLockRef = useRef(false);

  const loadOrInitiateSession = useCallback(async () => {
    if (txnParam) {
      if (loadedTxnRef.current === txnParam) {
        return;
      }
      loadedTxnRef.current = txnParam;
      setLoading(true);
      setLoadError("");
      try {
        const fetched = await paymentsApi.getDemo(txnParam);
        setPayment(fetched);
        if (fetched.status === "FAILED" && fetched.failure_reason) {
          setSubmitError(fetched.failure_reason);
        }
      } catch (err) {
        loadedTxnRef.current = "";
        setLoadError(extractErrorMessage(err, "Unable to load payment session."));
      } finally {
        setLoading(false);
      }
      return;
    }

    const parsedSeatIds = seatIdsParam
      ? seatIdsParam
          .split(",")
          .map((s) => Number(s.trim()))
          .filter((n) => Number.isInteger(n) && n > 0)
      : [];

    const hasValidAssigned =
      Number.isInteger(eventIdParam) && eventIdParam >= 1 && parsedSeatIds.length > 0;
    const hasValidGeneral =
      Number.isInteger(eventIdParam) &&
      eventIdParam >= 1 &&
      Number.isInteger(ticketsParam) &&
      ticketsParam >= 1;

    if (!hasValidAssigned && !hasValidGeneral) {
      setLoading(false);
      setLoadError("Invalid ticket checkout request. Please select an event and tickets/seats first.");
      return;
    }

    const requestKey = hasValidAssigned
      ? `${eventIdParam}:seats:${parsedSeatIds.join(",")}`
      : `${eventIdParam}:${ticketsParam}`;
    if (initiatedKeyRef.current === requestKey) {
      return;
    }
    initiatedKeyRef.current = requestKey;

    setLoading(true);
    setLoadError("");
    try {
      const created = hasValidAssigned
        ? await paymentsApi.initiateDemo(eventIdParam, { seatIds: parsedSeatIds })
        : await paymentsApi.initiateDemo(eventIdParam, ticketsParam);
      loadedTxnRef.current = created.transaction_id;
      setPayment(created);
      navigate(`/payment?txn=${created.transaction_id}`, { replace: true });
    } catch (err) {
      initiatedKeyRef.current = "";
      setLoadError(extractErrorMessage(err, "Unable to start demo checkout."));
    } finally {
      setLoading(false);
    }
  }, [txnParam, eventIdParam, ticketsParam, seatIdsParam, navigate]);

  useEffect(() => {
    loadOrInitiateSession();
  }, [loadOrInitiateSession]);

  const validateSelectedMethod = () => {
    if (!termsAccepted) {
      return "Please accept the Terms & Conditions and Demo Checkout Policy before proceeding.";
    }
    if (selectedMethod === "upi") {
      if (!upiId.trim() || !upiId.includes("@")) {
        return "Please enter a valid demo UPI ID (for example, name@upi).";
      }
    } else if (selectedMethod === "card") {
      const digits = cardDetails.number.replace(/\D/g, "");
      if (digits.length < 12) {
        return "Please enter a demo card number with at least 12 digits.";
      }
      if (!cardDetails.expiry.trim() || !cardDetails.cvv.trim() || !cardDetails.name.trim()) {
        return "Please complete expiry, CVV, and cardholder name (demo fields only).";
      }
    } else if (selectedMethod === "netbanking") {
      if (!selectedBank) {
        return "Please select a demo bank from the Net Banking list.";
      }
    }
    return "";
  };

  const handleSubmitPayment = async () => {
    if (!payment || confirmLockRef.current || submitting) {
      return;
    }

    const validationError = validateSelectedMethod();
    if (validationError) {
      setSubmitError(validationError);
      return;
    }

    setSubmitError("");
    confirmLockRef.current = true;
    setSubmitting(true);

    const simulateFailure =
      (selectedMethod === "upi" && upiId.trim().toLowerCase() === "fail@upi") ||
      (selectedMethod === "card" && cardDetails.number.replace(/\D/g, "").endsWith("0000"));

    try {
      const confirmed = await paymentsApi.confirmDemo(payment.transaction_id, {
        paymentMethod: selectedMethod,
        idempotencyKey: `idem-${payment.transaction_id}`,
        simulateFailure,
      });
      setPayment(confirmed);
    } catch (err) {
      setSubmitError(
        extractErrorMessage(
          err,
          "Demo payment could not be completed. No tickets were booked and no real money was charged."
        )
      );
    } finally {
      confirmLockRef.current = false;
      setSubmitting(false);
    }
  };

  const isConfirmed = payment?.status === "SUCCEEDED" && Boolean(payment?.booking);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <PaymentProgressHeader activeStep={isConfirmed ? 3 : 2} eventId={payment?.event_id} />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {loading ? (
          <LoadingSpinner label="Preparing demo checkout..." />
        ) : loadError ? (
          <div className="mx-auto max-w-xl space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <StatusBanner type="error" message={loadError} />
            <div className="flex flex-wrap gap-3">
              <Link
                to="/events"
                className="rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-700"
              >
                Browse Events
              </Link>
              <Link
                to="/"
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Back to Home
              </Link>
            </div>
          </div>
        ) : isConfirmed ? (
          <PaymentConfirmationView payment={payment} />
        ) : (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-[26px]">
                Demo Payment Checkout
              </h1>
              <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 sm:text-sm">
                <span>
                  Transaction ID:{" "}
                  <strong className="font-mono text-slate-800">{payment.transaction_id}</strong>
                </span>
                <span aria-hidden="true" className="text-slate-300">
                  |
                </span>
                <span className="font-medium text-amber-700">
                  Demo Payment – No real money is charged
                </span>
              </p>
            </div>

            {submitError && (
              <StatusBanner
                type="error"
                message={submitError}
                onDismiss={() => setSubmitError("")}
              />
            )}

            <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
              <div className="lg:col-span-8">
                <PaymentMethodSelector
                  transactionId={payment.transaction_id}
                  selectedMethod={selectedMethod}
                  onSelectMethod={(method) => {
                    setSubmitError("");
                    setSelectedMethod(method);
                  }}
                  upiId={upiId}
                  onUpiIdChange={setUpiId}
                  cardDetails={cardDetails}
                  onCardDetailsChange={setCardDetails}
                  selectedBank={selectedBank}
                  onBankChange={setSelectedBank}
                  selectedWallet={selectedWallet}
                  onWalletChange={setSelectedWallet}
                  termsAccepted={termsAccepted}
                  onTermsChange={setTermsAccepted}
                  submitting={submitting}
                  onSubmitPayment={handleSubmitPayment}
                />
              </div>

              <div className="lg:col-span-4">
                <BookingSummaryCard
                  payment={payment}
                  submitting={submitting}
                  onSubmitPayment={handleSubmitPayment}
                />
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
