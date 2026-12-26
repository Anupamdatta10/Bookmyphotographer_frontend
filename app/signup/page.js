"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import styles from "../auth.module.css";
import Navbar from "../components/Navbar";
import Modal from "../components/Modal";

export default function SignUpPage() {
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [userType, setUserType] = useState("");
  const [showDisclaimerModal, setShowDisclaimerModal] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [pendingUserType, setPendingUserType] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [phone, setPhone] = useState("");
  const router = useRouter();

  const userTypeOptions = [
    { value: "PHOTOGRAPHER", label: "Photographer" },
    { value: "PARTNER", label: "Client" },
  ];

  const disclaimerMessages = {
    PHOTOGRAPHER: "By registering as a Photographer, you agree to showcase your portfolio, accept bookings, and adhere to our platform's quality standards and commission terms.",
    PARTNER: "By registering to Book a Photographer, you agree to our booking terms, cancellation policy, and payment terms for hiring photographers through our platform.",
  };

  function handleUserTypeChange(event) {
    const selectedValue = event.target.value;
    setPendingUserType(selectedValue);
    setAcceptedTerms(false);
    setPhone("");
    setFieldErrors((errors) => ({ ...errors, userType: "" }));
    setShowDisclaimerModal(true);
  }

  function handleDisclaimerAccept() {
    if (!acceptedTerms) return;
    setUserType(pendingUserType);
    setShowDisclaimerModal(false);
  }

  function handleDisclaimerDecline() {
    setUserType("");
    setPendingUserType("");
    setAcceptedTerms(false);
    setPhone("");
    setShowDisclaimerModal(false);
    // Reset the select to empty
    const selectElement = document.querySelector('select[name="userType"]');
    if (selectElement) {
      selectElement.value = "";
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    if (isSubmitting) return;

    if (!userType) {
      setErrorMessage("Please select an account type before signing up.");
      return;
    }
    if (!acceptedTerms) {
      setErrorMessage("Please accept the Terms & Conditions before signing up.");
      return;
    }

    setShowConfirmModal(true);
  }

  function handleConfirmSubmit() {
    setShowConfirmModal(false);
      // The form will be submitted via the onSubmit handler
      const form = document.querySelector('form');
      if (form) {
        form.requestSubmit();
      }
    }

  async function submitForm(event) {
    event.preventDefault();
    if (isSubmitting) return;

    setErrorMessage("");
    const formData = new FormData(event.currentTarget);
    const nextFieldErrors = {};
    if (!userType) {
      nextFieldErrors.userType = "Please select an account type.";
    }
    const requiredFields = [
      ["fullName", "full name"],
      ["email", "email address"],
      ["phone", "mobile number"],
      ["password", "password"],
      ["confirmPassword", "confirm password"],
    ];

    for (const [fieldName, label] of requiredFields) {
      if (!String(formData.get(fieldName) ?? "").trim()) {
        nextFieldErrors[fieldName] = `Your ${label} is missing.`;
      }
    }
    const email = String(formData.get("email") ?? "").trim();
    const normalizedPhone = phone.replace(/\D/g, "");
    const password = formData.get("password");
    const confirmPassword = formData.get("confirmPassword");

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      nextFieldErrors.email = "Enter a valid email address.";
    }
    if (normalizedPhone && !/^\d{10}$/.test(normalizedPhone)) {
      nextFieldErrors.phone = "Enter a 10-digit phone number.";
    }
    if (String(password ?? "").trim() && password.length < 8) {
      nextFieldErrors.password = "Password must be at least 8 characters.";
    }
    if (password && confirmPassword && password !== confirmPassword) {
      nextFieldErrors.confirmPassword = "Passwords do not match.";
    }

    setFieldErrors(nextFieldErrors);
    if (Object.keys(nextFieldErrors).length > 0) {
      return;
    }

    setIsSubmitting(true);
    try {
      const signupPayload = {
        name: formData.get("fullName"),
        email: formData.get("email"),
        password,
        type: userType,
        phone: normalizedPhone,
        };
        // console.log(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/users/signup`);
        const response = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/users/signup`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(signupPayload),
        });

        if (!response.ok) {
          const errorData = await response.json().catch(() => null);
          setErrorMessage(errorData?.message || "Failed to create your account. Please try again.");
          setIsSubmitting(false);
          return;
        }

        window.sessionStorage.setItem("signupEmail", formData.get("email"));
        window.sessionStorage.setItem("signupPhone", normalizedPhone);
        window.sessionStorage.setItem("signupPayload", JSON.stringify(signupPayload));
        window.sessionStorage.removeItem("otpResendAttempts");
        window.sessionStorage.removeItem("otpResendAvailableAt");
        router.push("/otp");
      } catch {
        setErrorMessage("Could not connect to the server. Please try again.");
        setIsSubmitting(false);
      }
    }

  return (
    <main className={styles.page}>
      <Navbar current="signup" />
      <section className={styles.content}>
        <div className={styles.card}>
          <div className={styles.heading}>
            <h1>Create Your Account</h1>
            <p>Join our community of talented photographers</p>
          </div>
          <form className={styles.form} onSubmit={submitForm} noValidate>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>Account Type <span className={styles.requiredMarker} aria-hidden="true">*</span></span>
              <select
                name="userType"
                className={styles.typeSelect}
                value={userType}
                onChange={handleUserTypeChange}
                required
                aria-invalid={!userType && Boolean(fieldErrors.userType)}
                aria-describedby={!userType && fieldErrors.userType ? "userType-error" : undefined}
              >
                <option value="" disabled>
                  Select account type
                </option>
                {userTypeOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              {!userType && fieldErrors.userType && <span className={styles.fieldError} id="userType-error">{fieldErrors.userType}</span>}
            </label>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>Full Name <span className={styles.requiredMarker} aria-hidden="true">*</span></span>
              <input
                required
                name="fullName"
                placeholder="Enter your full name"
                aria-invalid={Boolean(fieldErrors.fullName)}
                aria-describedby={fieldErrors.fullName ? "fullName-error" : undefined}
                onChange={() => setFieldErrors((errors) => ({ ...errors, fullName: "" }))}
              />
              {fieldErrors.fullName && <span className={styles.fieldError} id="fullName-error">{fieldErrors.fullName}</span>}
            </label>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>Email Address <span className={styles.requiredMarker} aria-hidden="true">*</span></span>
              <input
                required
                name="email"
                type="email"
                placeholder="Enter your email"
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={fieldErrors.email ? "email-error" : undefined}
                onChange={() => setFieldErrors((errors) => ({ ...errors, email: "" }))}
              />
              {fieldErrors.email && <span className={styles.fieldError} id="email-error">{fieldErrors.email}</span>}
            </label>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>Mobile Number <span className={styles.requiredMarker} aria-hidden="true">*</span></span>
              <input
                required
                name="phone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                pattern="[0-9]{10}"
                value={phone}
                placeholder="Enter your 10-digit mobile number"
                aria-invalid={Boolean(fieldErrors.phone)}
                aria-describedby={fieldErrors.phone ? "phone-error" : undefined}
                onChange={(event) => {
                  setPhone(event.target.value.replace(/\D/g, "").slice(0, 10));
                  setFieldErrors((errors) => ({ ...errors, phone: "" }));
                }}
              />
              {fieldErrors.phone && <span className={styles.fieldError} id="phone-error">{fieldErrors.phone}</span>}
            </label>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>Password <span className={styles.requiredMarker} aria-hidden="true">*</span></span>
              <span className={styles.passwordInput}>
                <input
                  required
                  name="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Create a password"
                  aria-invalid={Boolean(fieldErrors.password)}
                  aria-describedby={fieldErrors.password ? "password-error" : undefined}
                  onChange={() => setFieldErrors((errors) => ({ ...errors, password: "" }))}
                />
                <button
                  className={styles.visibilityToggle}
                  type="button"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((visible) => !visible)}
                >
                  <svg
                    className={styles.eyeIcon}
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
                    <circle cx="12" cy="12" r="3" />
                    <path
                      className={showPassword ? styles.eyeSlashHidden : styles.eyeSlash}
                      d="m3 3 18 18"
                    />
                  </svg>
                </button>
              </span>
              {fieldErrors.password && <span className={styles.fieldError} id="password-error">{fieldErrors.password}</span>}
            </label>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>Confirm Password <span className={styles.requiredMarker} aria-hidden="true">*</span></span>
              <span className={styles.passwordInput}>
                <input
                  required
                  name="confirmPassword"
                  type={showConfirmPassword ? "text" : "password"}
                  placeholder="Confirm your password"
                  aria-invalid={Boolean(fieldErrors.confirmPassword)}
                  aria-describedby={fieldErrors.confirmPassword ? "confirmPassword-error" : undefined}
                  onChange={() => setFieldErrors((errors) => ({ ...errors, confirmPassword: "" }))}
                />
                <button
                  className={styles.visibilityToggle}
                  type="button"
                  aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                  aria-pressed={showConfirmPassword}
                  onClick={() => setShowConfirmPassword((visible) => !visible)}
                >
                  <svg
                    className={styles.eyeIcon}
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
                    <circle cx="12" cy="12" r="3" />
                    <path
                      className={showConfirmPassword ? styles.eyeSlashHidden : styles.eyeSlash}
                      d="m3 3 18 18"
                    />
                  </svg>
                </button>
              </span>
              {fieldErrors.confirmPassword && <span className={styles.fieldError} id="confirmPassword-error">{fieldErrors.confirmPassword}</span>}
            </label>
                        {errorMessage && (
              <p className={styles.formError} role="alert">
                <svg viewBox="0 0 20 20" aria-hidden="true">
                  <circle cx="10" cy="10" r="8" />
                  <path d="M10 6v5m0 3h.01" />
                </svg>
                {errorMessage}
              </p>
            )}
            <button className={styles.submit} type="submit" disabled={isSubmitting} aria-busy={isSubmitting}>
              {isSubmitting && <span className={styles.submitLoader} aria-hidden="true" />}
              {isSubmitting ? "Creating account..." : "Sign Up"}
            </button>
          </form>
          <p className={styles.switch}>
            Already have an account? <Link href="/signin">Sign In</Link>
          </p>
        </div>
      </section>
                <Modal
                  isOpen={showDisclaimerModal}
                  onClose={handleDisclaimerDecline}
                  title="Important Disclaimer"
                  confirmText="I Agree"
                  onConfirm={handleDisclaimerAccept}
                  cancelText="Decline"
                  confirmDisabled={!acceptedTerms}
                >
                  <p>{disclaimerMessages[pendingUserType]}</p>
                  <div className={styles.termsSummary}>
                    <b>Terms &amp; Conditions</b>
                    <ul>
                      <li>Provide accurate account and profile information.</li>
                      <li>Follow booking, payment, and cancellation policies.</li>
                      <li>Respect other users and upload only content you are allowed to share.</li>
                      <li>Do NOT publish your contact details anywhere.</li>
                    </ul>
                    <Link href="/terms-and-conditions" target="_blank">
                      Read the complete Terms &amp; Conditions
                    </Link>
                  </div>
                  <label className={styles.modalTermsAgreement}>
                    <input
                      type="checkbox"
                      checked={acceptedTerms}
                      onChange={(event) => setAcceptedTerms(event.target.checked)}
                    />
                    <span>I have read and agree to the Terms &amp; Conditions.</span>
                  </label>
                </Modal>
                <Modal
                  isOpen={showConfirmModal}
                  onClose={() => setShowConfirmModal(false)}
                  title="Confirm Registration"
                  confirmText="Confirm & Sign Up"
                  onConfirm={handleConfirmSubmit}
                  cancelText="Go Back"
                >
                  <p>
                    You are registering as <strong>{userTypeOptions.find((opt) => opt.value === userType)?.label || userType}</strong>.
                    Please confirm to proceed with account creation.
                  </p>
                </Modal>
              </main>
            );
          }
