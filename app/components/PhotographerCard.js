"use client";

import { useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import styles from "../page.module.css";

const photographerImageCache = new Map();
const MAX_CACHED_PHOTOGRAPHER_IMAGES = 30;

function preloadPhotographerImage(src) {
  if (!src) return;

  const cachedImage = photographerImageCache.get(src);
  if (cachedImage) {
    photographerImageCache.delete(src);
    photographerImageCache.set(src, cachedImage);
    return;
  }

  const image = new window.Image();
  image.decoding = "async";
  image.fetchPriority = "low";
  image.addEventListener(
    "error",
    () => {
      if (photographerImageCache.get(src) === image) {
        photographerImageCache.delete(src);
      }
    },
    { once: true },
  );
  photographerImageCache.set(src, image);
  if (photographerImageCache.size > MAX_CACHED_PHOTOGRAPHER_IMAGES) {
    const oldestSrc = photographerImageCache.keys().next().value;
    photographerImageCache.delete(oldestSrc);
  }
  image.src = src;
}

export default function PhotographerCard({ person }) {
  useEffect(() => {
    preloadPhotographerImage(person.image);
  }, [person.image]);

  const professionValue = Array.isArray(person.proffession)
    ? person.proffession.filter(Boolean).join(" and ")
    : person.proffession;
  const profession =
    typeof professionValue === "string" ? professionValue.trim() : "";
  const professionLabel = profession
    ? `${profession[0].toUpperCase()}${profession.slice(1)}`
    : "";

  return (
    <article className={styles.card}>
      <Link
        className={styles.cardOpen}
        href={`/photographers/profile?id=${encodeURIComponent(person._id)}`}
        aria-label={`View ${person.name}'s photographer profile`}
      >
        <div className={styles.photo}>
        <Image
          src={person.image}
          alt={person.name}
          width={700}
          height={520}
          unoptimized
          onError={(event) => {
            event.currentTarget.onerror = null;
            event.currentTarget.src = `${process.env.NEXT_PUBLIC_BASE_PATH || ""}/defolt_profile_pic.jpg`;
          }}
        />
        </div>
        <div className={styles.cardInfo}>
          <h3>
            {person.name}
            <span className={styles.verifiedBadge}>✓ Verified</span>
          </h3>
          <p className={styles.location}>● &nbsp;{person.location}</p>
          {professionLabel && (
            <p className={styles.profession}>Profession: {professionLabel}</p>
          )}
          {person.minimumDailyFees !== null &&
            person.minimumDailyFees !== undefined &&
            person.minimumDailyFees !== "" && (
              <p className={styles.dailyFee}>
                From ₹{Number(person.minimumDailyFees).toLocaleString("en-IN")} / day
              </p>
            )}
          <div className={styles.tags}>
            {person.tags.length ? (
              person.tags.slice(0, 3).map((tag) => <span key={tag}>{tag}</span>)
            ) : (
              <span>No Gears listed</span>
            )}
          </div>
          <div
            className={styles.rating}
            aria-label={
              person.rating > 0
                ? `${person.rating.toFixed(1)} out of 5 stars`
                : "No rating yet"
            }
          >
            <span className={styles.ratingStars} aria-hidden="true">
              <span>★★★★★</span>
              <span style={{ width: `${Math.max(0, Math.min(5, person.rating)) * 20}%` }}>
                ★★★★★
              </span>
            </span>
            <b>{person.rating.toFixed(1)}</b>
          </div>
        </div>
      </Link>
    </article>
  );
}
