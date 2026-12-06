"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { Button } from "@/components/ui/Button";
import { Price } from "@/components/ui/Price";
import { PaymentBadge } from "@/components/checkout/PaymentBadge";
import { useCartStore } from "@/store/cart-store";
import { useCurrencyStore } from "@/store/currency-store";
import { checkoutSchema, type CheckoutFormValues } from "@/lib/validation/checkout";
import { convertFromNGN, formatPrice } from "@/lib/currency";
import { generateOrderReference, savePendingOrder } from "@/lib/order";
import { cn } from "@/lib/utils";
import type { PaymentProvider, ShippingOption } from "@/types";
import type { SiteSettings } from "@/lib/site-settings";

export function CheckoutClient({
  shippingOptions,
  bankTransfer,
}: {
  shippingOptions: ShippingOption[];
  bankTransfer: SiteSettings["bankTransfer"];
}) {
  const items = useCartStore((s) => s.items);
  const subtotalNGN = useCartStore((s) => s.subtotalNGN());
  const currency = useCurrencyStore((s) => s.currency);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const paymentProvider: PaymentProvider = currency === "NGN" ? "bank_transfer" : "stripe";
  const bankTransferBlocked = paymentProvider === "bank_transfer" && !bankTransfer.enabled;

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<CheckoutFormValues>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: {
      country: currency === "NGN" ? "Nigeria" : "",
      shippingZone: "lagos",
      paymentProvider,
    },
  });

  useEffect(() => {
    setValue("paymentProvider", paymentProvider);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currency]);

  const shippingZone = watch("shippingZone");

  const shipping = shippingOptions.find((o) => o.id === shippingZone) ?? shippingOptions[0];
  const totalNGN = subtotalNGN + shipping.rateNGN;

  const displayedTotal = useMemo(
    () => formatPrice(totalNGN, currency),
    [totalNGN, currency]
  );

  if (items.length === 0) {
    return (
      <Container className="py-16 text-center">
        <p className="text-gray-500">Your cart is empty. Add something beautiful first.</p>
        <Button href="/shop" className="mt-6">
          Shop Collection
        </Button>
      </Container>
    );
  }

  async function onSubmit(values: CheckoutFormValues) {
    if (bankTransferBlocked) return;

    setSubmitting(true);
    setError(null);

    const reference = generateOrderReference();
    const origin = window.location.origin;
    const customer = {
      fullName: values.fullName,
      email: values.email,
      phone: values.phone,
      address: values.address,
      city: values.city,
      state: values.state,
      country: values.country,
    };

    savePendingOrder({
      reference,
      items,
      subtotalNGN,
      shippingNGN: shipping.rateNGN,
      totalNGN,
      currency,
      shippingZone: values.shippingZone,
      customer,
      paymentProvider: values.paymentProvider,
      paidAt: "",
    });

    try {
      // Record the order server-side before redirecting to the payment
      // provider, so it exists even if the customer never returns (closes
      // the tab, payment verify fails, etc.) — not just in sessionStorage.
      await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reference,
          items,
          subtotalNGN,
          shippingNGN: shipping.rateNGN,
          totalNGN,
          currency,
          shippingZone: values.shippingZone,
          customer,
          paymentProvider: values.paymentProvider,
        }),
      });

      if (values.paymentProvider === "bank_transfer") {
        // No payment gateway involved — the order is recorded as pending and
        // the customer transfers directly into the business account shown on
        // the confirmation page; an admin marks it paid from /admin/orders
        // once the transfer arrives.
        window.location.href = `${origin}/order-confirmation?provider=bank_transfer&reference=${reference}`;
        return;
      }

      if (values.paymentProvider === "stripe") {
        const amount = convertFromNGN(totalNGN, currency);
        const res = await fetch("/api/payments/stripe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: values.email,
            amount,
            currency,
            reference,
            productName: "Adaramaluti House of Fashion Order",
            successUrl: `${origin}/order-confirmation?provider=stripe&reference=${reference}&session_id={CHECKOUT_SESSION_ID}`,
            cancelUrl: `${origin}/checkout`,
            metadata: { reference },
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        window.location.href = data.url;
        return;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <div className="py-12 sm:py-16">
      <Container>
        <SectionHeading eyebrow="Checkout" title="Complete Your Order" />

        <form
          onSubmit={handleSubmit(onSubmit)}
          className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-[1fr_400px]"
        >
          <div className="space-y-8">
            <div>
              <h2 className="font-bold text-lg text-primary">Contact & Shipping</h2>
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Full Name" error={errors.fullName?.message}>
                  <input {...register("fullName")} className="input" />
                </Field>
                <Field label="Email" error={errors.email?.message}>
                  <input type="email" {...register("email")} className="input" />
                </Field>
                <Field label="Phone" error={errors.phone?.message}>
                  <input {...register("phone")} className="input" />
                </Field>
                <Field label="Country" error={errors.country?.message}>
                  <input {...register("country")} className="input" />
                </Field>
                <Field label="Address" error={errors.address?.message} full>
                  <input {...register("address")} className="input" />
                </Field>
                <Field label="City" error={errors.city?.message}>
                  <input {...register("city")} className="input" />
                </Field>
                <Field label="State" error={errors.state?.message}>
                  <input {...register("state")} className="input" />
                </Field>
              </div>
            </div>

            <div>
              <h2 className="font-bold text-lg text-primary">Shipping Method</h2>
              <div className="mt-4 space-y-3">
                {shippingOptions.map((option) => (
                  <label
                    key={option.id}
                    className={cn(
                      "flex cursor-pointer items-center justify-between rounded-xl border p-4",
                      shippingZone === option.id ? "border-primary bg-light" : "border-gray-200"
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="radio"
                        value={option.id}
                        {...register("shippingZone")}
                        className="h-4 w-4 accent-primary"
                      />
                      <div>
                        <p className="font-medium text-primary">{option.label}</p>
                        <p className="text-xs text-gray-500">
                          {option.description} · {option.etaDays}
                        </p>
                      </div>
                    </div>
                    <Price amountNGN={option.rateNGN} className="text-sm font-semibold text-primary" />
                  </label>
                ))}
              </div>
            </div>

            <div>
              <h2 className="font-bold text-lg text-primary">Payment Method</h2>
              <p className="mt-1 text-xs text-gray-500">
                {bankTransferBlocked
                  ? "Bank transfer is temporarily unavailable."
                  : currency === "NGN"
                    ? "Pay by direct bank transfer. Your account details and order reference will be shown on the next page."
                    : "Pay by international card, Apple Pay or Google Pay via Stripe."}
              </p>
              <input type="hidden" {...register("paymentProvider")} value={paymentProvider} />
              {bankTransferBlocked ? (
                <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                  Bank transfer is temporarily unavailable — please{" "}
                  <a href="/contact" className="font-medium underline">
                    contact us
                  </a>{" "}
                  to place an order.
                </div>
              ) : paymentProvider === "bank_transfer" ? (
                <div className="mt-4 rounded-xl border border-primary bg-light p-4">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-primary">Bank Transfer</span>
                    <PaymentBadge name="Bank Transfer" />
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                    <dt className="text-gray-500">Bank</dt>
                    <dd className="font-medium text-primary">{bankTransfer.bankName || "—"}</dd>
                    <dt className="text-gray-500">Account Number</dt>
                    <dd className="font-medium text-primary">{bankTransfer.accountNumber || "—"}</dd>
                    <dt className="text-gray-500">Account Name</dt>
                    <dd className="font-medium text-primary">{bankTransfer.accountName || "—"}</dd>
                  </dl>
                </div>
              ) : (
                <div className="mt-4 flex items-center justify-between rounded-xl border border-primary bg-light p-4">
                  <span className="font-medium text-primary">Stripe</span>
                  <div className="flex flex-wrap justify-end gap-1.5">
                    <PaymentBadge name="Stripe" />
                    <PaymentBadge name="Apple Pay" />
                    <PaymentBadge name="Google Pay" />
                  </div>
                </div>
              )}
            </div>

            {error && (
              <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600">{error}</p>
            )}
          </div>

          <div className="h-fit rounded-2xl bg-light p-6">
            <h2 className="font-bold text-lg text-primary">Order Summary</h2>
            <ul className="mt-4 space-y-3">
              {items.map((item) => (
                <li
                  key={`${item.productId}-${item.size}-${item.color}`}
                  className="flex items-center gap-3"
                >
                  <div className="relative h-14 w-11 shrink-0 overflow-hidden rounded-md bg-white">
                    <Image src={item.image} alt={item.name} fill sizes="44px" className="object-cover" />
                  </div>
                  <div className="flex-1 text-sm">
                    <p className="font-medium text-primary">{item.name}</p>
                    <p className="text-xs text-gray-500">
                      {item.color} / {item.size} × {item.quantity}
                    </p>
                  </div>
                  <Price amountNGN={item.priceNGN * item.quantity} className="text-sm font-semibold" />
                </li>
              ))}
            </ul>

            <div className="mt-5 space-y-2 border-t border-gray-200 pt-4 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-600">Subtotal</span>
                <Price amountNGN={subtotalNGN} />
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Shipping</span>
                <Price amountNGN={shipping.rateNGN} />
              </div>
              <div className="flex justify-between border-t border-gray-200 pt-2 font-bold text-primary">
                <span>Total</span>
                <span>{displayedTotal}</span>
              </div>
            </div>

            <Button
              type="submit"
              className="mt-6 w-full"
              size="lg"
              disabled={submitting || bankTransferBlocked}
            >
              {bankTransferBlocked
                ? "Unavailable"
                : submitting
                  ? "Placing Order..."
                  : paymentProvider === "bank_transfer"
                    ? "Place Order"
                    : `Pay ${displayedTotal}`}
            </Button>
            <p className="mt-3 text-center text-xs text-gray-500">
              {bankTransferBlocked
                ? "Contact us to place this order another way."
                : paymentProvider === "bank_transfer"
                  ? "Your order is placed once submitted; transfer the total to confirm it."
                  : "Payments are processed securely. We never store your card details."}
            </p>
          </div>
        </form>
      </Container>
    </div>
  );
}

function Field({
  label,
  error,
  full,
  children,
}: {
  label: string;
  error?: string;
  full?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={full ? "sm:col-span-2" : undefined}>
      <label className="mb-1 block text-sm font-medium text-gray-700">{label}</label>
      {children}
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}
