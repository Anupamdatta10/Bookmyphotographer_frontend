"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import styles from "./page.module.css";
import Navbar from "./components/Navbar";
import PhotographerCard from "./components/PhotographerCard";
import Footer from "./components/Footer";
import InfiniteScrollTrigger from "./components/InfiniteScrollTrigger";
import { WEST_BENGAL_DISTRICTS, WEST_BENGAL_CITIES_BY_DISTRICT } from "./constants/location";

const defaultProfileImage = `${process.env.NEXT_PUBLIC_BASE_PATH || ""}/defolt_profile_pic.jpg`;
const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || "";
const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "";
const PAGE_SIZE = 10;
const PRICE_RANGE_MIN = 0;
const DEFAULT_HERO_IMAGES = [
  "https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1800&q=85",
  "https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=1800&q=85",
  "https://images.unsplash.com/photo-1464366400600-7168b8af9bc3?auto=format&fit=crop&w=1800&q=85",
];

function addDailyFeeRangeParams(params, range) {
  if (!range) return;
  const [min, max] = range.split(":");
  params.set("minDailyFees", min);
  if (max) params.set("maxDailyFees", max);
}

function getImageUrl(path) {
  if (!path) return defaultProfileImage;
  if (/^https?:\/\//i.test(path)) return path;
  return `${process.env.NEXT_PUBLIC_BACKEND_URL}${path}`;
}

function getUploadUrl(path) {
  if (!path) return "";
  if (/^https?:\/\//i.test(path)) return path;
  // If path starts with /public/, it's a backend-served static file
  if (path.startsWith("/public/")) {
    return `${BACKEND_URL}${path}`;
  }

  return `${BASE_PATH}${path}`;
}

function mapPhotographer(user) {
  return {
    ...user,
    id: user._id,
    city: user.city,
    state: user.state,
    country: user.country,
    location: [user.city, user.state, user.country].filter(Boolean).join(", ") || "Location not provided",
    rating: Number(user.rating) || 0,
    reviews: Number(user.totalReviews) || 0,
    tags: Array.isArray(user.specialties) ? user.specialties : [],
    experience: user.experienceYears ? `${user.experienceYears} years` : "",
    image: getImageUrl(user.profileImageUrl),
  };
}

function matchesPhotographerSearch(user, search) {
  const normalizedSearch = search.trim().toLocaleLowerCase();
  if (!normalizedSearch) return true;
  const gears = Array.isArray(user.specialties)
    ? user.specialties
    : user.specialties
      ? String(user.specialties).split(",")
      : [];
  return [user.name, ...gears]
    .some((value) => String(value || "").toLocaleLowerCase().includes(normalizedSearch));
}

function mergePhotographersById(...groups) {
  const unique = new Map();
  groups.flat().forEach((user) => unique.set(String(user._id || user.id), user));
  return [...unique.values()];
}

async function getGearSearchParams(baseParams, search, signal) {
  if (!search.trim()) return [];
  const response = await fetch(`${BACKEND_URL}/api/photographers/specialties`, { signal });
  if (!response.ok) return [];
  const specialties = await response.json().catch(() => []);
  const term = search.trim().toLocaleLowerCase();
  return (Array.isArray(specialties) ? specialties : [])
    .filter((specialty) => String(specialty).toLocaleLowerCase().includes(term))
    .map((specialty) => {
      const params = new URLSearchParams(baseParams);
      params.delete("search");
      params.set("specialty", specialty);
      return params;
    });
}

function dateKey(year, month, day) {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function AvailabilityDatePicker({ value, onChange }) {
  const [isOpen, setIsOpen] = useState(false);
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const selected = value ? new Date(`${value}T00:00:00`) : new Date();
    return new Date(selected.getFullYear(), selected.getMonth(), 1);
  });
  const pickerRef = useRef(null);
  const year = visibleMonth.getFullYear();
  const month = visibleMonth.getMonth();
  const today = new Date();
  const todayKey = dateKey(today.getFullYear(), today.getMonth(), today.getDate());
  const days = [
    ...Array(new Date(year, month, 1).getDay()).fill(null),
    ...Array.from({ length: new Date(year, month + 1, 0).getDate() }, (_, index) => index + 1),
  ];

  useEffect(() => {
    if (!isOpen) return undefined;
    function closeOnOutsideClick(event) {
      if (!pickerRef.current?.contains(event.target)) setIsOpen(false);
    }
    document.addEventListener("mousedown", closeOnOutsideClick);
    return () => document.removeEventListener("mousedown", closeOnOutsideClick);
  }, [isOpen]);

  const selectedLabel = value
    ? new Date(`${value}T00:00:00`).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })
    : "Any event date";

  return (
    <div className={styles.datePicker} ref={pickerRef}>
      <button
        className={styles.datePickerTrigger}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        onClick={() => {
          if (value) {
            const selected = new Date(`${value}T00:00:00`);
            if (!Number.isNaN(selected.getTime())) setVisibleMonth(new Date(selected.getFullYear(), selected.getMonth(), 1));
          }
          setIsOpen((open) => !open);
        }}
      >
        <span className={styles.datePickerIcon} aria-hidden="true">▦</span>
        <span>{selectedLabel}</span>
        <span className={styles.datePickerChevron} aria-hidden="true">⌄</span>
      </button>
      {isOpen && (
        <div className={styles.calendarPopup} role="dialog" aria-label="Choose event date">
          <div className={styles.calendarHeader}>
            <button type="button" aria-label="Previous month" onClick={() => setVisibleMonth(new Date(year, month - 1, 1))}>‹</button>
            <div className={styles.calendarMonthYear}>
              <select
                aria-label="Choose month"
                value={month}
                onChange={(event) => setVisibleMonth(new Date(year, Number(event.target.value), 1))}
              >
                {Array.from({ length: 12 }, (_, index) => (
                  <option key={index} value={index}>
                    {new Date(2020, index, 1).toLocaleDateString(undefined, { month: "long" })}
                  </option>
                ))}
              </select>
              <select
                aria-label="Choose year"
                value={year}
                onChange={(event) => setVisibleMonth(new Date(Number(event.target.value), month, 1))}
              >
                {Array.from({ length: 11 }, (_, index) => today.getFullYear() + index).map((optionYear) => (
                  <option key={optionYear} value={optionYear}>{optionYear}</option>
                ))}
              </select>
            </div>
            <button type="button" aria-label="Next month" onClick={() => setVisibleMonth(new Date(year, month + 1, 1))}>›</button>
          </div>
          <div className={styles.calendarGrid}>
            {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((day) => <span className={styles.calendarWeekday} key={day}>{day}</span>)}
            {days.map((day, index) => {
              if (!day) return <span key={`empty-${index}`} />;
              const key = dateKey(year, month, day);
              const isPast = key < todayKey;
              return (
                <button
                  className={`${styles.calendarDay} ${value === key ? styles.calendarDaySelected : ""}`}
                  key={key}
                  type="button"
                  disabled={isPast}
                  aria-pressed={value === key}
                  onClick={() => { onChange(key); setIsOpen(false); }}
                >
                  {day}
                </button>
              );
            })}
          </div>
          <button className={styles.calendarClear} type="button" onClick={() => { onChange(""); setIsOpen(false); }}>Clear date</button>
        </div>
      )}
    </div>
  );
}

export default function Home() {
  const [slide, setSlide] = useState(0);
  const [displayedHeroImage, setDisplayedHeroImage] = useState(DEFAULT_HERO_IMAGES[0]);
  const heroImageCacheRef = useRef(new Map());
  const [partners, setPartners] = useState([]);
  const [partnersLoading, setPartnersLoading] = useState(true);
  const [partnersError, setPartnersError] = useState("");
  const [partnersPage, setPartnersPage] = useState(1);
  const [partnersHasMore, setPartnersHasMore] = useState(false);
  const [partnersLoadingMore, setPartnersLoadingMore] = useState(false);
  const [partnersMoreError, setPartnersMoreError] = useState("");
  const partnersLoadingRef = useRef(false);
  const [photographers, setPhotographers] = useState([]);
  const [photographersLoading, setPhotographersLoading] = useState(true);
  const [photographersError, setPhotographersError] = useState("");
  const [photographersPage, setPhotographersPage] = useState(1);
  const [photographersHasMore, setPhotographersHasMore] = useState(false);
  const [photographersLoadingMore, setPhotographersLoadingMore] = useState(false);
  const [photographersMoreError, setPhotographersMoreError] = useState("");
  const photographersLoadingRef = useRef(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedDistrict, setSelectedDistrict] = useState("");
  const [selectedCity, setSelectedCity] = useState("");
  const [selectedDailyFeeRange, setSelectedDailyFeeRange] = useState("");
  const [selectedAvailabilityDate, setSelectedAvailabilityDate] = useState("");
  const [priceRangeMax, setPriceRangeMax] = useState(0);
  const [priceRangeLoaded, setPriceRangeLoaded] = useState(false);
  const [priceRangeError, setPriceRangeError] = useState("");
  const [priceBounds, setPriceBounds] = useState({
    min: PRICE_RANGE_MIN,
    max: 0,
  });
  const [heroConfig, setHeroConfig] = useState({
    images: [],
    title: "Find the Perfect\nPhotographer for Your Event",
    description: "Talented. Trusted. Available.",
    script: "Moments\nThat Last Forever",
  });
  const [heroConfigLoaded, setHeroConfigLoaded] = useState(false);
  const swipeStartX = useRef(null);

  // Load hero images from backend API
  useEffect(() => {
    async function loadHeroImages() {
      try {
        const response = await fetch(`${BACKEND_URL}/api/hero-imgs/config`);
        if (response.ok) {
          const data = await response.json();
          setHeroConfig((prev) => ({
            ...prev,
            images: data.images || [],
            title: data.title || prev.title,
            description: data.description || prev.description,
            script: data.script || prev.script,
          }));
        }
      } catch (error) {
        console.error("Failed to load hero images from backend:", error);
      } finally {
        setHeroConfigLoaded(true);
      }
    }
    loadHeroImages();

    // Listen for changes from admin panel
    function handleCustomEvent(event) {
      if (event.detail?.hero) {
        let heroData = event.detail.hero;
        // Migration for old format
        if (heroData.image && !heroData.images) {
          heroData = { ...heroData, images: heroData.image ? [heroData.image] : [] };
        }
        setHeroConfig((prev) => ({ ...prev, ...heroData }));
      }
    }

    window.addEventListener("heroConfigChanged", handleCustomEvent);

    return () => {
      window.removeEventListener("heroConfigChanged", handleCustomEvent);
    };
  }, []);

  useEffect(() => {
    let isCurrent = true;

    fetch(`${BACKEND_URL}/api/photographers/stats`)
      .then(async (response) => {
        const result = await response.json().catch(() => null);
        if (!response.ok) {
          throw new Error(result?.message || "Could not load photographer price range.");
        }
        return result;
      })
      .then((result) => {
        const maximum = Number(result?.maxDailyFees);
        if (!Number.isFinite(maximum) || maximum < 0) {
          throw new Error("The photographer price range is invalid.");
        }

        if (isCurrent) {
          const max = Math.ceil(maximum);
          setPriceRangeMax(max);
          setPriceBounds({ min: PRICE_RANGE_MIN, max });
        }
      })
      .catch((error) => {
        if (isCurrent) {
          setPriceRangeError(error.message || "Could not load photographer price range.");
        }
      })
      .finally(() => {
        if (isCurrent) setPriceRangeLoaded(true);
      });

    return () => {
      isCurrent = false;
    };
  }, []);

  // Apply text updates from the admin editor when it is open in the same tab.
  useEffect(() => {
    function handleCustomEvent(event) {
      if (event.detail?.hero) {
        setHeroConfig((prev) => ({
          ...prev,
          title: event.detail.hero.title || prev.title,
          description: event.detail.hero.description || prev.description,
          script: event.detail.hero.script || prev.script,
        }));
      }
    }

    window.addEventListener("heroConfigChanged", handleCustomEvent);

    return () => {
      window.removeEventListener("heroConfigChanged", handleCustomEvent);
    };
  }, []);

  useEffect(() => {
    let isCurrent = true;
    fetch(
      `${BACKEND_URL}/api/partner-companies?status=Published&page=1&limit=${PAGE_SIZE}`,
    )
      .then(async (response) => {
        const result = await response.json().catch(() => null);
        if (!response.ok) {
          throw new Error(result?.message || "Could not load partner companies.");
        }
        return result;
      })
      .then((result) => {
        if (!isCurrent) return;
        const publishedPartners = Array.isArray(result?.data)
          ? result.data.filter((partner) => partner.status === "Published")
          : [];
        setPartners(
          publishedPartners.map((partner) => ({
            ...partner,
            id: String(partner._id ?? partner.id),
          })),
        );
        setPartnersPage(1);
        setPartnersHasMore(Number(result?.total) > publishedPartners.length);
      })
      .catch((error) => {
        if (isCurrent) {
          setPartnersError(error.message || "Could not load partner companies.");
        }
      })
      .finally(() => {
        if (isCurrent) setPartnersLoading(false);
      });

    return () => {
      isCurrent = false;
    };
  }, []);

  const loadMorePartners = useCallback(async () => {
    if (!partnersHasMore || partnersLoadingRef.current) return;
    partnersLoadingRef.current = true;
    setPartnersLoadingMore(true);
    setPartnersMoreError("");
    try {
      const nextPage = partnersPage + 1;
      const response = await fetch(
        `${BACKEND_URL}/api/partner-companies?status=Published&page=${nextPage}&limit=${PAGE_SIZE}`,
      );
      const result = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(result?.message || "Could not load more partner companies.");
      }
      const records = (Array.isArray(result?.data) ? result.data : [])
        .filter((partner) => partner.status === "Published")
        .map((partner) => ({
          ...partner,
          id: String(partner._id ?? partner.id),
        }));
      setPartners((current) => [...current, ...records]);
      setPartnersPage(nextPage);
      setPartnersHasMore(nextPage * PAGE_SIZE < Number(result?.total ?? nextPage * PAGE_SIZE + records.length));
    } catch (error) {
      setPartnersMoreError(error.message || "Could not load more partner companies.");
    } finally {
      partnersLoadingRef.current = false;
      setPartnersLoadingMore(false);
    }
  }, [partnersHasMore, partnersPage]);

  // Use custom hero images if available, otherwise fall back to default rotation
  // Only use backend images after they're loaded to avoid SSR flash of default images
  const heroImages = useMemo(
    () => heroConfigLoaded && heroConfig.images.length > 0
      ? heroConfig.images.map((img) => getUploadUrl(typeof img === "string" ? img : img.url))
      : DEFAULT_HERO_IMAGES,
    [heroConfig.images, heroConfigLoaded],
  );
  const activeSlide = slide % heroImages.length;

  useEffect(() => {
    heroImages.forEach((url) => {
      if (!url || heroImageCacheRef.current.has(url)) return;
      const image = new window.Image();
      image.decoding = "async";
      heroImageCacheRef.current.set(url, image);
      image.src = url;
    });

    const activeImageUrl = heroImages[activeSlide];
    const activeImage = heroImageCacheRef.current.get(activeImageUrl);
    if (!activeImage) return;

    let isCurrent = true;
    activeImage.decode().then(() => {
      if (isCurrent) setDisplayedHeroImage(activeImageUrl);
    }).catch((error) => {
      if (isCurrent) {
        console.error("Failed to load hero image:", activeImageUrl, error);
      }
    });

    return () => {
      isCurrent = false;
    };
  }, [heroImages, activeSlide]);

  useEffect(() => {
    if (!heroConfigLoaded || heroImages.length <= 1) return;

    const interval = setInterval(() => {
      setSlide((currentSlide) => (currentSlide + 1) % heroImages.length);
    }, 5000);

    return () => clearInterval(interval);
  }, [heroConfigLoaded, heroImages.length, slide]);

  useEffect(() => {
    let isCurrent = true;
    let controller;
    const timeoutId = setTimeout(async () => {
      controller = new AbortController();
      setPhotographersLoading(true);
      setPhotographersError("");

      setPhotographers([]);
      setPhotographersPage(1);
      setPhotographersHasMore(false);
      setPhotographersMoreError("");
      const params = new URLSearchParams({ page: "1", limit: String(PAGE_SIZE) });
      if (searchTerm.trim()) params.set("search", searchTerm.trim());
      if (selectedDistrict) {
        params.set("district", selectedDistrict);
        const districtCities = WEST_BENGAL_CITIES_BY_DISTRICT[selectedDistrict] || [];
        if (districtCities.length) {
          params.set(
            "districtCities",
            districtCities.map((city) => city.value).join(","),
          );
        }
      }
      if (selectedCity) params.set("city", selectedCity);
      addDailyFeeRangeParams(params, selectedDailyFeeRange);
      if (selectedAvailabilityDate) params.set("availableDate", selectedAvailabilityDate);

      try {
        const requests = [params, ...await getGearSearchParams(params, searchTerm, controller.signal)];
        const results = await Promise.all(requests.map(async (requestParams) => {
          const response = await fetch(
            `${BACKEND_URL}/api/photographers?${requestParams.toString()}`,
            { signal: controller.signal },
          );
          const result = await response.json().catch(() => null);
          if (!response.ok) throw new Error(result?.message || "Could not load photographers.");
          return result;
        }));
        if (isCurrent) {
          const users = mergePhotographersById(...results.map((entry) => Array.isArray(entry?.data) ? entry.data : []));
          setPhotographers(
            users
              .filter((user) => user.status === "active")
              .filter((user) => matchesPhotographerSearch(user, searchTerm))
              .map(mapPhotographer),
          );
          setPhotographersPage(1);
          setPhotographersHasMore(results.some((entry) => Number(entry?.total) > (entry?.data?.length || 0)));
        }
      } catch (error) {
        if (isCurrent && error.name !== "AbortError") {
          setPhotographersError(error.message || "Could not load photographers.");
          setPhotographers([]);
        }
      } finally {
        if (isCurrent) setPhotographersLoading(false);
      }
    }, 300);

    return () => {
      isCurrent = false;
      clearTimeout(timeoutId);
      controller?.abort();
    };
  }, [searchTerm, selectedDistrict, selectedCity, selectedDailyFeeRange, selectedAvailabilityDate]);

  const loadMorePhotographers = useCallback(async () => {
    if (!photographersHasMore || photographersLoadingRef.current) return;
    photographersLoadingRef.current = true;
    setPhotographersLoadingMore(true);
    setPhotographersMoreError("");

    const params = new URLSearchParams({
      page: String(photographersPage + 1),
      limit: String(PAGE_SIZE),
    });
    if (searchTerm.trim()) params.set("search", searchTerm.trim());
    if (selectedDistrict) {
      params.set("district", selectedDistrict);
      const districtCities = WEST_BENGAL_CITIES_BY_DISTRICT[selectedDistrict] || [];
      if (districtCities.length) {
        params.set("districtCities", districtCities.map((city) => city.value).join(","));
      }
    }
    if (selectedCity) params.set("city", selectedCity);
    addDailyFeeRangeParams(params, selectedDailyFeeRange);
    if (selectedAvailabilityDate) params.set("availableDate", selectedAvailabilityDate);

    try {
      const requests = [params, ...await getGearSearchParams(params, searchTerm)];
      const results = await Promise.all(requests.map(async (requestParams) => {
        const response = await fetch(`${BACKEND_URL}/api/photographers?${requestParams.toString()}`);
        const result = await response.json().catch(() => null);
        if (!response.ok) throw new Error(result?.message || "Could not load more photographers.");
        return result;
      }));
      const users = mergePhotographersById(...results.map((entry) => Array.isArray(entry?.data) ? entry.data : []));
      const records = users
        .filter((user) => user.status === "active")
        .filter((user) => matchesPhotographerSearch(user, searchTerm))
        .map(mapPhotographer);
      setPhotographers((current) => mergePhotographersById(current, records));
      setPhotographersPage(photographersPage + 1);
      setPhotographersHasMore(results.some((entry) => (photographersPage + 1) * PAGE_SIZE < Number(entry?.total ?? 0)));
    } catch (error) {
      setPhotographersMoreError(error.message || "Could not load more photographers.");
    } finally {
      photographersLoadingRef.current = false;
      setPhotographersLoadingMore(false);
    }
  }, [
    photographersHasMore,
    photographersPage,
    searchTerm,
    selectedCity,
    selectedDistrict,
    selectedDailyFeeRange,
    selectedAvailabilityDate,
  ]);

  function handleHeroPointerDown(event) {
    swipeStartX.current = null;
    if (event.target.closest("button, a, input")) return;

    swipeStartX.current = event.clientX;
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handleHeroPointerUp(event) {
    if (swipeStartX.current === null) return;

    const distance = event.clientX - swipeStartX.current;
    swipeStartX.current = null;

    if (Math.abs(distance) < 50) return;

    setSlide((currentSlide) =>
      distance < 0
        ? (currentSlide + 1) % heroImages.length
        : (currentSlide + heroImages.length - 1) % heroImages.length,
    );
  }

  function handleHeroPointerCancel() {
    swipeStartX.current = null;
  }

  function resetPhotographerResults() {
    setPhotographers([]);
    setPhotographersPage(1);
    setPhotographersHasMore(false);
    setPhotographersMoreError("");
    setPhotographersError("");
    setPhotographersLoading(true);
  }

  const handleSearchChange = (e) => {
    setSearchTerm(e.target.value);
    resetPhotographerResults();
  };

  const handleClearFilters = () => {
    setSearchTerm("");
    setSelectedDistrict("");
    setSelectedCity("");
    setSelectedDailyFeeRange("");
    setSelectedAvailabilityDate("");
    setPriceBounds({ min: PRICE_RANGE_MIN, max: priceRangeMax });
    resetPhotographerResults();
  };

  const handlePriceRangeChange = (type, nextValue) => {
    const value = Number(nextValue);
    if (!Number.isFinite(value) || !priceRangeMax) return;

    const nextBounds = { ...priceBounds };
    if (type === "min") {
      nextBounds.min = Math.min(Math.max(value, PRICE_RANGE_MIN), priceBounds.max - 1);
    } else {
      nextBounds.max = Math.max(Math.min(value, priceRangeMax), priceBounds.min + 1);
    }

    setPriceBounds(nextBounds);
    setSelectedDailyFeeRange(`${nextBounds.min}:${nextBounds.max}`);
    resetPhotographerResults();
  };

  const handleDistrictChange = (e) => {
    setSelectedDistrict(e.target.value);
    setSelectedCity("");
    resetPhotographerResults();
  };

  const handleAvailabilityDateChange = (date) => {
    setSelectedAvailabilityDate(date);
    resetPhotographerResults();
  };

  const handleCityChange = (e) => {
    setSelectedCity(e.target.value);
    resetPhotographerResults();
  };

  return (
    <main id="home" className={styles.page}>
      <Navbar />
      <section
        className={styles.hero}
        onPointerDown={handleHeroPointerDown}
        onPointerUp={handleHeroPointerUp}
        onPointerCancel={handleHeroPointerCancel}
      >
        {!heroConfigLoaded && heroConfig.images.length === 0 ? (
          <div className={styles.heroLoading}>Loading hero images...</div>
        ) : (
          <>
            <div
              key={displayedHeroImage}
              className={styles.heroImage}
              style={{
                backgroundImage: `linear-gradient(90deg, rgba(4, 20, 28, .68), rgba(4, 20, 28, .06)), url(${displayedHeroImage})`,
              }}
            />
            {heroImages.length > 1 && (
              <>
                <button
                  type="button"
                  className={`${styles.arrow} ${styles.left}`}
                  onClick={() =>
                    setSlide((activeSlide + heroImages.length - 1) % heroImages.length)
                  }
                  aria-label="Previous hero image"
                >
                  ‹
                </button>
                <button
                  type="button"
                  className={`${styles.arrow} ${styles.right}`}
                  onClick={() => setSlide((activeSlide + 1) % heroImages.length)}
                  aria-label="Next hero image"
                >
                  ›
                </button>
                <div className={styles.dots}>
                  {heroImages.map((_, index) => (
                    <button
                      type="button"
                      key={index}
                      className={activeSlide === index ? styles.selected : ""}
                      onClick={() => setSlide(index)}
                      aria-label={`Show slide ${index + 1}`}
                    />
                  ))}
                </div>
              </>
            )}
            <div className={styles.heroWords}>
              <h1 dangerouslySetInnerHTML={{ __html: heroConfig.title.replace(/\n/g, "<br />") }} />
              <p>{heroConfig.description}</p>
            </div>
            <p className={styles.script} dangerouslySetInnerHTML={{ __html: heroConfig.script.replace(/\n/g, "<br />") }} />
          </>
        )}
      </section>
      <section className={styles.partners}>
        <h2>Our Esteemed Clients</h2>
        <p>Proud to work with amazing organizations</p>
        {partnersLoading ? (
          <p className={styles.partnerState} role="status">
            Loading partner companies...
          </p>
        ) : partnersError ? (
          <p className={styles.partnerState} role="alert">
            {partnersError}
          </p>
        ) : partners.length === 0 ? (
          <p className={styles.partnerState}>
            No partner companies are available yet.
          </p>
        ) : (
          <div
            className={`${styles.partnerGrid} ${
              partners.length > 4 ? styles.hasMarquee : ""
            }`}
          >
            <div className={styles.partnerTrack}>
              {[false, true].map((isDuplicate) => (
                <div
                  className={styles.partnerSet}
                  aria-hidden={isDuplicate}
                  key={isDuplicate ? "duplicate" : "original"}
                >
                  {partners.map((partner) => (
                    <article key={`${partner.id}-${isDuplicate ? "duplicate" : "original"}`}>
                      {partner.imageUrl && (
                        <div className={styles.partnerImageWrapper}>
                          <Image
                            src={getUploadUrl(partner.imageUrl)}
                            alt={partner.name}
                            width={80}
                            height={80}
                            className={styles.partnerImage}
                          />
                        </div>
                      )}
                      <h3>{partner.name}</h3>
                      <small>{partner.description}</small>
                      <div aria-label={`${partner.name} social profiles`}>
                        {partner.facebookUrl && (
                          <a
                            className={styles.partnerFacebook}
                            href={partner.facebookUrl}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={`${partner.name} on Facebook`}
                          >
                            f
                          </a>
                        )}
                        {partner.instagramUrl && (
                          <a
                            className={styles.partnerInstagram}
                            href={partner.instagramUrl}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={`${partner.name} on Instagram`}
                          >
                            ◎
                          </a>
                        )}
                        {partner.youtubeUrl && (
                          <a
                            className={styles.partnerYoutube}
                            href={partner.youtubeUrl}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={`${partner.name} on YouTube`}
                          >
                            <Image
                              src={`${BASE_PATH}/youtube.svg`}
                              alt=""
                              width={18}
                              height={18}
                            />
                          </a>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              ))}
            </div>
          </div>
        )}
        {!partnersLoading && !partnersError && partners.length > 0 && (
          <InfiniteScrollTrigger
            hasMore={partnersHasMore}
            isLoading={partnersLoadingMore}
            onLoadMore={loadMorePartners}
            error={partnersMoreError}
            onRetry={loadMorePartners}
            loadingLabel="Loading more partner companies..."
          />
        )}
      </section>
      <section id="photographers" className={styles.photographers}>
        <div className={styles.sectionHeading}>
          <div>
            <h2>Our Photographers</h2>
            <p>
              Browse and explore talented photographers. Click on a profile to
              view details.
            </p>
          </div>
          <button
            className={styles.scrollHintButton}
            type="button"
            aria-label="Scroll to photographer listings"
            onClick={() => document.getElementById("photographer-listings")?.scrollIntoView({ behavior: "smooth", block: "start" })}
          >
            <span className={styles.scrollHintText}>Scroll to discover more</span>
            <span className={styles.scrollHintIcon} aria-hidden="true">
              <svg viewBox="0 0 20 20" focusable="false">
                <path d="m5 7.5 5 5 5-5" />
              </svg>
            </span>
          </button>
        </div>

        {/* Search Section */}
        <div className={styles.filterSection}>
          <div className={styles.searchBox}>
            <span className={styles.searchIcon}>⌕</span>
            <input
              type="text"
              placeholder="Search photographers or gears..."
              value={searchTerm}
              onChange={handleSearchChange}
              aria-label="Search photographers or gears"
            />
          </div>
          <div className={styles.filterDropdowns}>
            <select
              value={selectedDistrict}
              onChange={handleDistrictChange}
              aria-label="Filter by district"
              className={styles.filterSelect}
            >
              <option value="">All Districts</option>
              {WEST_BENGAL_DISTRICTS.map((district) => (
                <option key={district.value} value={district.value}>
                  {district.label}
                </option>
              ))}
            </select>
            <select
              value={selectedCity}
              onChange={handleCityChange}
              aria-label="Filter by city"
              className={styles.filterSelect}
              disabled={!selectedDistrict}
            >
              <option value="">All Cities</option>
              {selectedDistrict && WEST_BENGAL_CITIES_BY_DISTRICT[selectedDistrict]?.map((city) => (
                <option key={city.value} value={city.value}>
                  {city.label}
                </option>
              ))}
            </select>
            <AvailabilityDatePicker value={selectedAvailabilityDate} onChange={handleAvailabilityDateChange} />
          </div>
          <div className={styles.priceFilters}>
            <div className={styles.priceControl}>
              <h3 className={styles.priceTitle}>Price and Deals</h3>
              <div className={styles.priceRangeCard}>
                <div className={styles.priceRangeValue}>
                  ₹{priceBounds.min.toLocaleString()} — ₹{priceBounds.max.toLocaleString()}+
                </div>
                <div className={styles.priceSlider}>
                  <div
                    className={styles.priceSliderRange}
                    style={{
                      left: `${priceRangeMax ? (priceBounds.min / priceRangeMax) * 100 : 0}%`,
                      width: `${priceRangeMax ? ((priceBounds.max - priceBounds.min) / priceRangeMax) * 100 : 0}%`,
                    }}
                  />
                  <input
                    type="range"
                    min={PRICE_RANGE_MIN}
                    max={priceRangeMax}
                    step={1}
                    value={priceBounds.min}
                    aria-label="Minimum price"
                    onChange={(event) => handlePriceRangeChange("min", event.target.value)}
                    disabled={!priceRangeLoaded || !priceRangeMax || Boolean(priceRangeError)}
                  />
                  <input
                    type="range"
                    min={PRICE_RANGE_MIN}
                    max={priceRangeMax}
                    step={1}
                    value={priceBounds.max}
                    aria-label="Maximum price"
                    onChange={(event) => handlePriceRangeChange("max", event.target.value)}
                    disabled={!priceRangeLoaded || !priceRangeMax || Boolean(priceRangeError)}
                  />
                </div>
                {priceRangeError && (
                  <p className={styles.priceRangeMessage} role="alert">
                    {priceRangeError}
                  </p>
                )}
              </div>
            </div>
            <button
              className={styles.clearButton}
              type="button"
              onClick={handleClearFilters}
              disabled={
                !searchTerm &&
                !selectedDistrict &&
                !selectedCity &&
                !selectedDailyFeeRange
                && !selectedAvailabilityDate
              }
            >
              Clear
            </button>
          </div>
        </div>

        {photographersLoading ? (
          <div id="photographer-listings" className={styles.loading}>
            <i />
            <span>Loading photographers...</span>
          </div>
        ) : photographersError ? (
          <p id="photographer-listings" className={styles.photographerState} role="alert">
            {photographersError}
          </p>
        ) : photographers.length ? (
          <>
            <div id="photographer-listings" className={styles.grid}>
              {photographers.map((person) => (
                <PhotographerCard
                  key={person._id}
                  person={person}
                />
              ))}
            </div>
            <InfiniteScrollTrigger
              hasMore={photographersHasMore}
              isLoading={photographersLoadingMore}
              onLoadMore={loadMorePhotographers}
              error={photographersMoreError}
              onRetry={loadMorePhotographers}
              loadingLabel="Loading more photographers..."
            />
          </>
        ) : (
          <p id="photographer-listings" className={styles.photographerState}>
            {searchTerm.trim() || selectedDistrict || selectedCity || selectedAvailabilityDate
              ? "No photographers match your search or filters."
              : "No photographer profiles are available yet."}
          </p>
        )}
      </section>
      <Footer />
    </main>
  );
}
