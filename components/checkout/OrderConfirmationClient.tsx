"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, XCircle, Loader2, Landmark } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { Button } from "@/components/ui/Button";
import { Price } from "@/components/ui/Price";
import { OrderReceipt } from "@/components/checkout/OrderReceipt";
import { getPendingOrder } from "@/lib/order";
import { useCartStore } from "@/store/cart-store";
import type { SiteSettings } from "@/lib/site-settings";
import type { OrderDetails, ShippingOption } from "@/types";

type Status = "verifying" | "success" | "failed" | "awaiting_transfer";

export function OrderConfirmationClient({
  shippingOptions,
  bankTransfer,
}: {
  shippingOptions: ShippingOption[];
  bankTransfer: SiteSettings["bankTransfer"];
}) {
  const searchParams = useSearchParams();
  const clearCart = useCartStore((s) => s.clear);
  const [status, setStatus] = useState<Status>("verifying");
  const [order, setOrder] = useState<OrderDetails | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    async function verify() {
      const provider = searchParams.get("provider");
      const reference = searchParams.get("reference");

      if (!provider || !reference) {
        setStatus("failed");
        setErrorMessage("Missing order reference.");
        return;
      }

      const pending = getPendingOrder(reference);
      if (!pending) {
        setStatus("failed");
        setErrorMessage("We couldn't find this order in your session.");
        return;
      }

      if (provider === "bank_transfer") {
        setOrder(pending);
        setStatus("awaiting_transfer");
        clearCart();
        return;
      }

      try {
        let successful = false;

        if (provider === "stripe") {
          const sessionId = searchParams.get("session_id");
          const res = await fetch(`/api/payments/stripe?session_id=${sessionId}`);
          const data = await res.json();
          if (!res.ok) throw new Error(data.error);
          successful = data.successful;
        }

        if (successful) {
          setOrder({ ...pending, paidAt: new Date().toISOString() });
          setStatus("success");
          clearCart();
        } else {
          setStatus("failed");
          setErrorMessage("Payment could not be confirmed.");
        }
      } catch (err) {
        setStatus("failed");
        setErrorMessage(err instanceof Error ? err.message : "Verification failed.");
      }
    }

    verify();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="py-16">
      <Container>
        {status === "verifying" && (
          <div className="flex flex-col items-center gap-3 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-accent" />
            <p className="text-gray-600">Verifying your payment...</p>
          </div>
        )}

        {status === "failed" && (
          <div className="flex flex-col items-center gap-3 text-center">
            <XCircle className="h-12 w-12 text-red-500" />
            <h1 className="font-bold text-2xl text-primary">Payment Not Confirmed</h1>
            <p className="max-w-md text-gray-600">
              {errorMessage ??
                "We could not confirm your payment. If you were charged, please contact us with your reference."}
            </p>
            <Button href="/checkout" className="mt-4">
              Return to Checkout
            </Button>
          </div>
        )}

        {status === "awaiting_transfer" && order && (
          <div>
            <div className="mb-8 flex flex-col items-center gap-3 text-center">
              <Landmark className="h-12 w-12 text-accent" />
              <h1 className="font-bold text-3xl text-primary">
                Thank You, {order.customer.fullName.split(" ")[0]}!
              </h1>
              <p className="max-w-md text-gray-600">
                Your order has been received. Complete it by transferring the total below — we&apos;ll
                confirm once payment is received.
              </p>
            </div>

            <div className="mx-auto max-w-2xl rounded-2xl border border-primary bg-light p-6">
              <h2 className="font-bold text-lg text-primary">Bank Transfer Details</h2>
              <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                <dt className="text-gray-500">Bank</dt>
                <dd className="font-medium text-primary">{bankTransfer.bankName || "—"}</dd>
                <dt className="text-gray-500">Account Number</dt>
                <dd className="font-medium text-primary">{bankTransfer.accountNumber || "—"}</dd>
                <dt className="text-gray-500">Account Name</dt>
                <dd className="font-medium text-primary">{bankTransfer.accountName || "—"}</dd>
                <dt className="text-gray-500">Amount</dt>
                <dd className="font-bold text-primary">
                  <Price amountNGN={order.totalNGN} />
                </dd>
                <dt className="text-gray-500">Reference (use as narration)</dt>
                <dd className="font-bold text-primary">{order.reference}</dd>
              </dl>
              <p className="mt-4 text-xs text-gray-500">
                Please include the reference above in your transfer narration so we can match your
                payment. Questions? Contact us with your reference.
              </p>
            </div>

            <div className="mt-8 flex justify-center gap-3">
              <Button href="/shop" variant="outline">
                Continue Shopping
              </Button>
              <Button href="/">Back Home</Button>
            </div>
          </div>
        )}

        {status === "success" && order && (
          <div>
            <div className="mb-8 flex flex-col items-center gap-3 text-center">
              <CheckCircle2 className="h-12 w-12 text-accent" />
              <h1 className="font-bold text-3xl text-primary">Thank You, {order.customer.fullName.split(" ")[0]}!</h1>
              <p className="max-w-md text-gray-600">
                Your order has been confirmed. A receipt has been sent to {order.customer.email}.
              </p>
            </div>
            <OrderReceipt order={order} shippingOptions={shippingOptions} />
            <div className="mt-8 flex justify-center gap-3">
              <Button href="/shop" variant="outline">
                Continue Shopping
              </Button>
              <Button href="/" >Back Home</Button>
            </div>
          </div>
        )}
      </Container>
    </div>
  );
}
