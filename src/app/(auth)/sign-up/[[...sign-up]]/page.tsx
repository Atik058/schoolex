import { SignUp } from "@clerk/nextjs";

export default function SignUpPage() {
  return (
    <div className="flex min-h-[calc(100vh-140px)] items-center justify-center px-4 py-12">
      <SignUp
        appearance={{
          variables: {
            colorPrimary: "var(--primary)",
            colorBackground: "var(--surface)",
            colorText: "var(--foreground)",
            colorTextSecondary: "var(--foreground)",
            colorInputBackground: "var(--muted)",
            colorInputBorder: "var(--border)",
            colorInputText: "var(--foreground)",
            borderRadius: "var(--radius-button)",
            fontFamily: "var(--font-poppins), sans-serif",
          },
          elements: {
            card: "bg-[var(--surface)] border border-[var(--border)] shadow-xl rounded-[var(--radius-card)] p-6",
            headerTitle: "text-[var(--foreground)] font-semibold text-2xl",
            headerSubtitle: "text-[var(--foreground)] opacity-70 text-sm",
            socialButtonsBlockButton: "border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--muted)] text-[var(--foreground)]",
            formButtonPrimary: "bg-[var(--primary)] hover:opacity-90 text-white font-medium py-2.5 shadow-md transition-all",
            formFieldInput: "bg-[var(--muted)] border-[var(--border)] text-[var(--foreground)] focus:border-[var(--primary)] focus:ring-[var(--primary)]",
            footerActionLink: "text-[var(--primary)] hover:underline",
            identityPreviewText: "text-[var(--foreground)]",
            formFieldLabel: "text-[var(--foreground)] font-medium text-xs",
            dividerLine: "bg-[var(--border)]",
            dividerText: "text-[var(--foreground)] opacity-50 text-xs",
          },
        }}
      />
    </div>
  );
}
