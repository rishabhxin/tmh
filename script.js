"use strict";

/* ============================================================================
   The Minute Health — Standalone UI Script
   Works on any static host or directly from local HTML files (file://).
   Handles navigation menus, search/filtering of visible HTML cards,
   featured carousel controls, localStorage bookmarks, and demo form checks.
   ============================================================================ */

document.addEventListener("DOMContentLoaded", () => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const all = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const page = document.body.dataset.page || "";
  const rootPrefix = document.body.dataset.root || "";

  const norm = (value) =>
    String(value || "")
      .toLowerCase()
      .replace(/[.’']/g, "")
      .trim();

  const words = (value) =>
    norm(value)
      .replace(/&/g, " and ")
      .split(/[\s,()/–-]+/)
      .filter(Boolean);

  const matchesQuery = (text, query) => {
    const tokens = words(query);
    if (!tokens.length) return true;
    const hay = words(text);
    return tokens.every((token) => hay.some((word) => word.startsWith(token)));
  };

  function readStore(key, fallback = []) {
    try {
      const raw = localStorage.getItem("tmh." + key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function writeStore(key, value) {
    try {
      localStorage.setItem("tmh." + key, JSON.stringify(value));
    } catch {
      // Ignore storage errors in restricted browsing modes.
    }
  }

  function showToast(message, showSavedLink = true) {
    const toast = $("#toast");
    if (!toast) return;
    const label = $("span", toast);
    const link = $("a", toast);
    if (label) label.textContent = message;
    if (link) link.classList.toggle("is-empty-hidden", !showSavedLink);
    toast.classList.add("is-visible");
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => toast.classList.remove("is-visible"), 3600);
  }

  /* --------------------------------------------------------------------------
     1. Navigation Dropdowns, Location Selector & Mobile Menu Drawer
     -------------------------------------------------------------------------- */
  const closeMenus = () => {
    all(".dropdown").forEach((dropdown) => {
      dropdown.classList.remove("is-open");
      const trigger = $(".trigger", dropdown);
      if (trigger) trigger.setAttribute("aria-expanded", "false");
    });
  };

  const savedArea = readStore("area", "All locations");
  const areaLabel = $(".location .trigger span");
  if (areaLabel && typeof savedArea === "string" && savedArea) {
    areaLabel.textContent =
      savedArea === "All locations" ? areaLabel.dataset.prompt || "All locations" : savedArea;
  }

  document.addEventListener("click", (event) => {
    // Dropdown triggers
    const trigger = event.target.closest(".dropdown .trigger");
    if (trigger) {
      const dropdown = trigger.closest(".dropdown");
      const willOpen = !dropdown.classList.contains("is-open");
      closeMenus();
      if (willOpen) {
        dropdown.classList.add("is-open");
        trigger.setAttribute("aria-expanded", "true");
      }
      return;
    }

    // Location menu buttons
    const areaBtn = event.target.closest("[data-area]");
    if (areaBtn) {
      const area = areaBtn.dataset.area;
      writeStore("area", area);
      closeMenus();
      if (areaLabel) {
        areaLabel.textContent = area === "All locations" ? "Location" : area;
      }
      if (page === "doctors") {
        const locInput = $('input[name="loc"]');
        if (locInput) {
          locInput.value = area === "All locations" ? "" : area;
          locInput.dispatchEvent(new Event("input", { bubbles: true }));
        }
      } else {
        const locParam = area === "All locations" ? "" : "?loc=" + encodeURIComponent(area);
        location.href = rootPrefix + "doctors.html" + locParam;
      }
      return;
    }

    // Close dropdowns when clicking outside
    if (!event.target.closest(".dropdown")) {
      closeMenus();
    }

    // Mobile nav drawer open
    if (event.target.closest(".hamb")) {
      const panel = $("#nav-panel");
      if (panel) panel.showModal();
      return;
    }

    // Dialog close button
    if (event.target.closest("[data-close]")) {
      const dialog = event.target.closest("dialog");
      if (dialog) dialog.close();
      return;
    }

    // Backdrop click on <dialog>
    if (event.target.matches("dialog")) {
      const rect = event.target.getBoundingClientRect();
      if (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      ) {
        event.target.close();
      }
      return;
    }

    // Save / Bookmark doctor profile button
    const saveBtn = event.target.closest("[data-save]");
    if (saveBtn) {
      toggleSavedDoctor(saveBtn);
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeMenus();
  });

  /* --------------------------------------------------------------------------
     2. Saved & Recently Viewed Doctors (localStorage)
     -------------------------------------------------------------------------- */
  function extractDoctorMeta(saveBtn) {
    const id = saveBtn.dataset.save;
    const card = saveBtn.closest(".doctor-card");
    if (card) {
      return {
        id,
        name: card.dataset.name || $("h3", card)?.textContent.trim() || "Doctor",
        speciality: card.dataset.speciality || $(".doc-name > span", card)?.textContent.trim() || "",
        qualifications: card.dataset.qualifications || $(".doc-name > p", card)?.textContent.trim() || "",
        experience: card.dataset.experience || "",
        clinic: card.dataset.clinic || "",
        location: card.dataset.location || "",
        availability: card.dataset.availability || "",
        fee: card.dataset.fee || "",
        url: card.dataset.url || $("a.stretch", card)?.getAttribute("href") || "doctor-profile.html",
      };
    }

    const body = document.body.dataset;
    return {
      id,
      name: body.profileName || $("h1")?.textContent.trim() || "Doctor",
      speciality: body.profileSpeciality || "",
      qualifications: body.profileQualifications || "",
      experience: body.profileExperience || "",
      clinic: body.profileClinic || "",
      location: body.profileLocation || "",
      availability: body.profileAvailability || "",
      fee: body.profileFee || "",
      url: location.pathname.split("/").pop() || "doctor-profile.html",
    };
  }

  function syncSaveButtons() {
    const saved = readStore("saved", []);
    const savedIds = new Set(saved.map((item) => item.id));
    all("[data-save]").forEach((btn) => {
      btn.setAttribute("aria-pressed", String(savedIds.has(btn.dataset.save)));
    });
  }

  function toggleSavedDoctor(saveBtn) {
    const id = saveBtn.dataset.save;
    if (!id) return;
    const saved = readStore("saved", []);
    const exists = saved.some((item) => item.id === id);
    const updated = exists
      ? saved.filter((item) => item.id !== id)
      : [extractDoctorMeta(saveBtn), ...saved];

    writeStore("saved", updated);
    syncSaveButtons();

    const toast = $("#toast");
    const msg = exists
      ? toast?.dataset.removed || "Removed from saved doctors"
      : toast?.dataset.added || "Profile saved";
    showToast(msg, !exists);

    if (page === "saved") renderSavedPage();
  }

  function recordRecentProfile() {
    if (page !== "doctor-profile") return;
    const body = document.body.dataset;
    if (!body.profileId) return;
    const item = {
      id: body.profileId,
      name: body.profileName || $("h1")?.textContent.trim() || "Doctor",
      speciality: body.profileSpeciality || "",
      qualifications: body.profileQualifications || "",
      experience: body.profileExperience || "",
      clinic: body.profileClinic || "",
      location: body.profileLocation || "",
      availability: body.profileAvailability || "",
      fee: body.profileFee || "",
      url: location.pathname.split("/").pop() || "doctor-profile.html",
    };
    const recent = readStore("recent", []).filter((entry) => entry.id !== item.id);
    writeStore("recent", [item, ...recent].slice(0, 9));
  }

  function buildSavedCard(doc) {
    const article = document.createElement("article");
    article.className = "doctor-card card";
    article.dataset.id = doc.id;
    article.dataset.name = doc.name;
    article.dataset.speciality = doc.speciality;
    article.dataset.qualifications = doc.qualifications;
    article.dataset.experience = doc.experience;
    article.dataset.clinic = doc.clinic;
    article.dataset.location = doc.location;
    article.dataset.availability = doc.availability;
    article.dataset.fee = doc.fee;
    article.dataset.url = doc.url;

    const safe = (str) => {
      const div = document.createElement("div");
      div.textContent = str || "";
      return div.innerHTML;
    };

    const href = doc.url.replace(/^\.\.\//, "");
    article.innerHTML = `
      <div class="doc-top">
        <div class="missing-photo">
          <svg aria-hidden="true" width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="7" r="4" /><path d="M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2" /></svg>
        </div>
        <div class="doc-name">
          <span>${safe(doc.speciality)}</span>
          <h3><a class="stretch" href="${safe(href)}">${safe(doc.name)}</a></h3>
          <p>${safe(doc.qualifications)}</p>
        </div>
        <button type="button" class="save square" data-save="${safe(doc.id)}" aria-pressed="false" aria-label="Save profile" title="Save profile">
          <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h12a1 1 0 0 1 1 1v17l-7-5-7 5V4a1 1 0 0 1 1-1Z" /></svg>
        </button>
      </div>
      ${doc.experience ? `<div class="doc-meta"><span>${safe(doc.experience)} years of experience</span></div>` : ""}
      <div class="doc-lines">
        ${doc.clinic ? `<div><span>${safe(doc.clinic)}</span></div>` : ""}
        ${doc.location ? `<div><span>${safe(doc.location)}</span></div>` : ""}
        ${doc.availability ? `<div><span>${safe(doc.availability)}</span></div>` : ""}
      </div>
      <div class="doc-foot">
        <div>
          <b>${doc.fee ? "₹" + safe(doc.fee) : "Ask clinic"}</b>
          <small>Consultation fee</small>
        </div>
        <a href="${safe(href)}" class="btn soft">View Profile</a>
      </div>
    `;
    return article;
  }

  function renderSavedPage() {
    const savedGrid = $("#saved");
    const recentGrid = $("#recent");
    if (!savedGrid || !recentGrid) return;

    const saved = readStore("saved", []);
    const recent = readStore("recent", []);

    savedGrid.replaceChildren(...saved.map(buildSavedCard));
    recentGrid.replaceChildren(...recent.map(buildSavedCard));

    $("#no-saved")?.classList.toggle("is-empty-hidden", saved.length > 0);
    $("#no-recent")?.classList.toggle("is-empty-hidden", recent.length > 0);
    $("#clear-recent")?.classList.toggle("is-empty-hidden", recent.length === 0);

    const clearBtn = $("#clear-recent");
    if (clearBtn) {
      clearBtn.onclick = () => {
        writeStore("recent", []);
        renderSavedPage();
      };
    }
    syncSaveButtons();
  }

  syncSaveButtons();
  recordRecentProfile();
  if (page === "saved") renderSavedPage();

  /* --------------------------------------------------------------------------
     3. Homepage Featured Carousel Controls
     -------------------------------------------------------------------------- */
  const carousel = $("#featured");
  if (carousel) {
    const stepButtons = all("[data-step]");
    const updateButtons = () => {
      const canScroll = carousel.scrollWidth > carousel.clientWidth + 2;
      stepButtons.forEach((btn) => {
        btn.disabled = !canScroll;
      });
      if (canScroll && stepButtons.length >= 2) {
        stepButtons[0].disabled = carousel.scrollLeft < 2;
        stepButtons[1].disabled =
          carousel.scrollLeft >= carousel.scrollWidth - carousel.clientWidth - 2;
      }
    };

    stepButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const step = Number(btn.dataset.step) || 1;
        const cardWidth = carousel.firstElementChild
          ? carousel.firstElementChild.getBoundingClientRect().width + 22
          : 340;
        carousel.scrollBy({
          left: step * cardWidth,
          behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
        });
      });
    });

    carousel.addEventListener("scroll", updateButtons);
    window.addEventListener("resize", updateButtons);
    updateButtons();
  }

  /* --------------------------------------------------------------------------
     4. Doctors Directory Page Filtering & Sorting (doctors.html)
     -------------------------------------------------------------------------- */
  if (page === "doctors") {
    const list = $("#doctor-list");
    const cards = all(".doctor-card", list);
    const searchForm = $(".search-box");
    const filtersForm = $("#filters");
    const sortSelect = $("#sort-select");
    const countEl = $("#count");
    const activeFiltersEl = $("#active-filters");
    const noResultsEl = $("#no-results");
    const sidebar = $("#sidebar");
    const drawer = $("#drawer");
    const openFilterBtn = $("#open-filter");

    // Populate dynamic dropdowns from visible cards
    const populateSelect = (selectName, values) => {
      const sel = filtersForm?.elements[selectName];
      if (!sel) return;
      const existing = new Set(Array.from(sel.options).map((o) => o.value));
      [...new Set(values.filter(Boolean))].sort().forEach((val) => {
        if (!existing.has(val)) sel.add(new Option(val, val));
      });
    };

    populateSelect("area", cards.map((c) => c.dataset.location));
    populateSelect("clinic", cards.map((c) => c.dataset.clinic));
    populateSelect(
      "degree",
      cards.flatMap((c) => (c.dataset.qualifications || "").split(",").map((v) => v.trim()))
    );

    // Read initial ?q= and ?loc= params
    const params = new URLSearchParams(location.search);
    if (searchForm) {
      if (params.get("q")) searchForm.elements.q.value = params.get("q");
      if (params.get("loc")) searchForm.elements.loc.value = params.get("loc");
    }

    const matchYears = (exp, rule) => {
      if (!rule) return true;
      const num = Number(exp) || 0;
      if (rule === "Under 10 years") return num > 0 && num < 10;
      if (rule === "10+ years") return num >= 10;
      if (rule === "15+ years") return num >= 15;
      if (rule === "20+ years") return num >= 20;
      return true;
    };

    const matchFee = (fee, rule) => {
      if (!rule) return true;
      const num = Number(fee) || 0;
      if (rule === "Up to ₹500") return num > 0 && num <= 500;
      if (rule === "₹501 – ₹800") return num >= 501 && num <= 800;
      if (rule === "₹801 – ₹1,200") return num >= 801 && num <= 1200;
      if (rule === "Above ₹1,200") return num > 1200;
      return true;
    };

    function applyDoctorFilters() {
      const q = searchForm?.elements.q.value.trim() || "";
      const loc = searchForm?.elements.loc.value.trim() || "";
      const f = filtersForm ? Object.fromEntries(new FormData(filtersForm)) : {};

      const visible = [];
      cards.forEach((card) => {
        const d = card.dataset;
        const ok =
          matchesQuery(card.textContent, q) &&
          matchesQuery(d.location || card.textContent, loc) &&
          (!f.spec || norm(d.speciality) === norm(f.spec)) &&
          (!f.area || norm(d.location) === norm(f.area)) &&
          matchYears(d.experience, f.years) &&
          matchFee(d.fee, f.fee) &&
          (!f.gender || norm(d.gender) === norm(f.gender)) &&
          (!f.degree || norm(d.qualifications).includes(norm(f.degree))) &&
          (!f.clinic || norm(d.clinic) === norm(f.clinic)) &&
          (!f.type || norm(d.types).includes(norm(f.type))) &&
          (!f.day || norm(d.days).includes(norm(f.day)));

        card.classList.toggle("is-filtered-out", !ok);
        if (ok) visible.push(card);
      });

      // Sort visible cards
      const sortMode = sortSelect?.value || "";
      if (sortMode) {
        visible.sort((a, b) => {
          if (sortMode === "exp") return (Number(b.dataset.experience) || 0) - (Number(a.dataset.experience) || 0);
          if (sortMode === "lo") return (Number(a.dataset.fee) || 999999) - (Number(b.dataset.fee) || 999999);
          if (sortMode === "hi") return (Number(b.dataset.fee) || 0) - (Number(a.dataset.fee) || 0);
          return 0;
        });
        visible.forEach((card) => list.append(card));
      }

      // Keep the static sponsored banner positioned after the 3rd visible organic doctor card
      const searchAd = $(".ad-doctor-search", list);
      if (searchAd) {
        searchAd.classList.toggle("is-filtered-out", visible.length === 0);
        if (visible.length > 0) {
          const anchorCard = visible[Math.min(2, visible.length - 1)];
          anchorCard.after(searchAd);
        }
      }

      if (countEl) {
        countEl.textContent = `${visible.length} ${visible.length === 1 ? "professional" : "professionals"}`;
      }
      if (noResultsEl) {
        noResultsEl.classList.toggle("is-visible", visible.length === 0);
      }

      // Render active filter tags
      if (activeFiltersEl) {
        activeFiltersEl.replaceChildren();
        const chips = [];
        if (q) chips.push(["q", q]);
        if (loc) chips.push(["loc", loc]);
        Object.entries(f).forEach(([k, v]) => {
          if (v) chips.push([k, v]);
        });
        chips.forEach(([key, val]) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.textContent = val + " ×";
          btn.onclick = () => {
            if (key === "q" && searchForm) searchForm.elements.q.value = "";
            else if (key === "loc" && searchForm) searchForm.elements.loc.value = "";
            else if (filtersForm?.elements[key]) filtersForm.elements[key].value = "";
            applyDoctorFilters();
          };
          activeFiltersEl.append(btn);
        });
      }
    }

    searchForm?.addEventListener("submit", (e) => {
      e.preventDefault();
      applyDoctorFilters();
    });
    searchForm?.addEventListener("input", applyDoctorFilters);
    filtersForm?.addEventListener("change", applyDoctorFilters);
    sortSelect?.addEventListener("change", applyDoctorFilters);

    all("[data-reset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (searchForm) searchForm.reset();
        if (filtersForm) filtersForm.reset();
        if (sortSelect) sortSelect.value = "";
        applyDoctorFilters();
      });
    });

    // Mobile filter drawer
    const syncDrawer = () => {
      if (!sidebar || !drawer || !filtersForm) return;
      if (window.innerWidth <= 1000) {
        if (!drawer.contains(filtersForm)) drawer.append(filtersForm);
      } else {
        if (drawer.open) drawer.close();
        if (!sidebar.contains(filtersForm)) sidebar.append(filtersForm);
      }
    };
    openFilterBtn?.addEventListener("click", () => {
      syncDrawer();
      drawer?.showModal();
    });
    window.addEventListener("resize", syncDrawer);
    syncDrawer();
    applyDoctorFilters();
  }

  /* --------------------------------------------------------------------------
     5. Catalog Search & Location Filter (clinics, specialities, services, detail pages)
     -------------------------------------------------------------------------- */
  const catalogQuery = $("#catalog-query");
  const catalogArea = $("#catalog-area");
  if (catalogQuery || catalogArea) {
    const items = all("#clinic-list > .clinic-card, #spec-list > .spec-card, #service-list > .service-card, [data-filter-list] > .doctor-card, [data-filter-list] > .clinic-card");
    const noResultsEl = $("#no-results");

    if (catalogArea && items.length) {
      const existing = new Set(Array.from(catalogArea.options).map((o) => o.value));
      const locations = [...new Set(items.map((el) => el.dataset.location).filter(Boolean))].sort();
      locations.forEach((loc) => {
        if (!existing.has(loc)) catalogArea.add(new Option(loc, loc));
      });
    }

    function applyCatalogFilter() {
      const q = catalogQuery?.value.trim() || "";
      const area = catalogArea?.value || "";
      let visibleCount = 0;

      items.forEach((item) => {
        const text = item.textContent + " " + (item.dataset.keywords || "") + " " + (item.dataset.location || "");
        const ok =
          matchesQuery(text, q) &&
          (!area || norm(item.dataset.location || item.textContent).includes(norm(area)));
        item.classList.toggle("is-filtered-out", !ok);
        if (ok) visibleCount++;
      });

      if (noResultsEl && items.length > 0) {
        noResultsEl.classList.toggle("is-visible", visibleCount === 0);
      }
    }

    catalogQuery?.addEventListener("input", applyCatalogFilter);
    catalogArea?.addEventListener("change", applyCatalogFilter);
    all("[data-clear]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (catalogQuery) catalogQuery.value = "";
        if (catalogArea) catalogArea.value = "";
        applyCatalogFilter();
      });
    });
  }

  /* --------------------------------------------------------------------------
     6. Demo Enquiry Forms (contact.html & for-doctors.html)
     -------------------------------------------------------------------------- */
  const enquiryForm = $("#enquiry");
  const confirmation = $("#confirmation");
  if (enquiryForm && confirmation) {
    enquiryForm.addEventListener("submit", (event) => {
      event.preventDefault();

      const fileInput = $('input[type="file"]', enquiryForm);
      if (fileInput?.files?.[0]) {
        const file = fileInput.files[0];
        const validType = ["image/jpeg", "image/png", "image/webp"].includes(file.type);
        const validSize = file.size <= 5 * 1024 * 1024;
        fileInput.setCustomValidity(validType && validSize ? "" : enquiryForm.dataset.photo || "Invalid photo.");
      } else if (fileInput) {
        fileInput.setCustomValidity("");
      }

      if (!enquiryForm.reportValidity()) return;

      enquiryForm.classList.add("is-hidden");
      confirmation.classList.add("is-visible");
      confirmation.focus();
    });

    const resetBtn = $("button", confirmation);
    resetBtn?.addEventListener("click", () => {
      enquiryForm.reset();
      enquiryForm.classList.remove("is-hidden");
      confirmation.classList.remove("is-visible");
    });
  }
});
