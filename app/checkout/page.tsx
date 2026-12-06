import type { Metadata } from "next";
import { CheckoutClient } from "@/components/checkout/CheckoutClient";
import { getShippingOptions } from "@/lib/shipping";
import { getSiteSettings } from "@/lib/site-settings";

export const metadata: Metadata = {
  title: "Checkout",
};

export default function CheckoutPage() {
  return (
    <CheckoutClient
      shippingOptions={getShippingOptions()}
      bankTransfer={getSiteSettings().bankTransfer}
    />
  );
}
