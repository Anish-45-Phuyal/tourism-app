const destinations = [
  {
    name: "Kathmandu Valley",
    region: "Bagmati",
    activities: "Temples · Architecture",
    description: "Explore the courtyards and temples of Patan Durbar Square, then walk around Boudhanath Stupa."
  },
  {
    name: "Pokhara",
    region: "Gandaki",
    activities: "Boating · Hiking",
    description: "Rent a boat on Phewa Lake or head to Sarangkot for views of the Annapurna range on a clear morning."
  },
  {
    name: "Chitwan National Park",
    region: "Bagmati",
    activities: "Wildlife · Birdwatching",
    description: "Join a guided outing from Sauraha to look for greater one-horned rhinos and birds."
  },
  {
    name: "Lumbini",
    region: "Lumbini Province",
    activities: "Pilgrimage · History",
    description: "Visit the Maya Devi Temple, then walk or cycle between monasteries in the sacred garden area."
  }
];

const search = document.querySelector("#search");
const savedOnly = document.querySelector("#saved-only");
const results = document.querySelector("#destinations");
const count = document.querySelector("#result-count");
const storageKey = "explore-nepal-saved-destinations";
const saved = loadSavedDestinations();

function loadSavedDestinations() {
  try {
    const names = JSON.parse(localStorage.getItem(storageKey));
    return new Set(Array.isArray(names) ? names : []);
  } catch {
    return new Set();
  }
}

function renderDestinations() {
  const query = search.value.trim().toLowerCase();
  const matches = destinations.filter(destination =>
    (!savedOnly.checked || saved.has(destination.name)) &&
    Object.values(destination).some(value => value.toLowerCase().includes(query))
  );

  results.replaceChildren(...matches.map(({ name, region, activities, description }) => {
    const card = document.createElement("article");
    const location = document.createElement("small");
    const title = document.createElement("h2");
    const tags = document.createElement("small");
    const summary = document.createElement("p");
    const save = document.createElement("button");
    location.textContent = region;
    title.textContent = name;
    tags.textContent = activities;
    summary.textContent = description;
    save.type = "button";
    save.textContent = "Save to trip";
    save.setAttribute("aria-label", `Save ${name} to trip`);
    save.setAttribute("aria-pressed", String(saved.has(name)));
    save.addEventListener("click", () => {
      if (saved.has(name)) saved.delete(name);
      else saved.add(name);

      try {
        localStorage.setItem(storageKey, JSON.stringify([...saved]));
      } catch {
        // The trip list still works for the current page when storage is unavailable.
      }
      if (savedOnly.checked) {
        renderDestinations();
        (results.querySelector("button") || savedOnly).focus();
      } else {
        save.setAttribute("aria-pressed", String(saved.has(name)));
      }
    });
    card.append(location, title, tags, summary, save);
    return card;
  }));

  count.textContent = matches.length === 0
    ? (savedOnly.checked && !query ? "No saved destinations yet." : "No destinations match your search.")
    : `${matches.length} destination${matches.length === 1 ? "" : "s"}`;
}

search.addEventListener("input", renderDestinations);
savedOnly.addEventListener("change", renderDestinations);
renderDestinations();
