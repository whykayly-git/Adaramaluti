"use client";

import { useRef, useState } from "react";
import { Container } from "@/components/ui/Container";
import { Button } from "@/components/ui/Button";

export function NewsletterSection() {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const honeypotRef = useRef<HTMLInputElement>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email) return;
    if (honeypotRef.current?.value) {
      setSubmitted(true);
      setEmail("");
      return;
    }
    try {
      await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
    } catch {
      // Subscribing is low-stakes; fail quietly rather than blocking the visitor.
    }
    setSubmitted(true);
    setEmail("");
  }

  return (
    <section className="py-16 sm:py-24">
      <Container>
        <div className="rounded-3xl bg-light px-6 py-14 text-center sm:px-16">
          <h2 className="font-bold text-3xl text-primary sm:text-4xl">Join the Inner Circle</h2>
          <p className="mx-auto mt-3 max-w-md text-gray-600">
            Get early access to new collections, trunk shows and private styling sessions.
          </p>
          {submitted ? (
            <p className="mt-6 font-semibold text-accent">
              Thank you for joining — welcome to Adaramaluti.
            </p>
          ) : (
            <form
              onSubmit={onSubmit}
              className="relative mx-auto mt-6 flex max-w-md flex-col gap-3 sm:flex-row"
            >
              <input
                ref={honeypotRef}
                type="text"
                name="website"
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                className="absolute left-[-9999px] top-0 h-px w-px opacity-0"
              />
              <label htmlFor="home-newsletter" className="sr-only">
                Email address
              </label>
              <input
                id="home-newsletter"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email"
                className="w-full rounded-full border border-gray-200 bg-white px-5 py-3 text-sm focus:border-accent focus:outline-none"
              />
              <Button type="submit" className="shrink-0">
                Subscribe
              </Button>
            </form>
          )}
        </div>
      </Container>
    </section>
  );
}
