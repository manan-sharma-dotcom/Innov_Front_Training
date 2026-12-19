const form = document.querySelector("#search-form");
const cityInput = document.querySelector("#city-input");
const submitBtn = form.querySelector("button");
const statusEl = document.querySelector("#status");
const resultEl = document.querySelector("#result");

const setStatus = (message, type = "") => {
  statusEl.textContent = message;
  statusEl.className = `status ${type}`;
};

const showWeather = ({ city, country, temp, windSpeed, humidity }) => {
  resultEl.innerHTML = `
    <h2>${city}, ${country}</h2>
    <p class="temp">${temp}°C</p>
    <p>Humidity: ${humidity}% | Wind: ${windSpeed} km/h</p>
  `;
  resultEl.classList.remove("hidden");
};

const fetchWeatherByCity = async (cityName) => {
  const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cityName)}&count=1`;
  const geoRes = await fetch(geoUrl);

  if (!geoRes.ok) {
    throw new Error(`Geocoding failed (${geoRes.status})`);
  }

  const geoData = await geoRes.json();
  const location = geoData.results?.[0];

  if (!location) {
    throw new Error(`No city found matching "${cityName}"`);
  }

  const { latitude, longitude, name, country } = location;
  const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,wind_speed_10m`;
  const weatherRes = await fetch(weatherUrl);

  if (!weatherRes.ok) {
    throw new Error(`Weather fetch failed (${weatherRes.status})`);
  }

  const weatherData = await weatherRes.json();
  const current = weatherData.current;

  return {
    city: name,
    country,
    temp: current.temperature_2m,
    humidity: current.relative_humidity_2m,
    windSpeed: current.wind_speed_10m,
  };
};

form.addEventListener("submit", async (e) => {
  e.preventDefault();

  const city = cityInput.value.trim();
  if (!city) {
    resultEl.classList.add("hidden");
    setStatus("Please enter a city name.", "error");
    return;
  }

  resultEl.classList.add("hidden");
  submitBtn.disabled = true;
  setStatus("Loading weather data...", "loading");

  try {
    const data = await fetchWeatherByCity(city);
    setStatus("");
    showWeather(data);
  } catch (err) {
    setStatus(err.message, "error");
  } finally {
    submitBtn.disabled = false;
  }
});