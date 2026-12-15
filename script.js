const cityName = document.getElementById("city-name");
const statusText = document.getElementById("status");
const weatherContent = document.getElementById("weather-content");
const currentWeather = document.querySelector(".current-weather");
const forecast = document.querySelector(".forecast");
const locationButton = document.getElementById("location");

const cityList = document.getElementById("city-list");
const cityForm = document.getElementById("city-form");
const cityInput = document.getElementById("city-input");
const cityError = document.getElementById("city-error");
const cityOptions = document.getElementById("cities");

const cities = [
    { name: "Москва", latitude: 55.75, longitude: 37.62 },
    { name: "Санкт-Петербург", latitude: 59.93, longitude: 30.31 },
    { name: "Казань", latitude: 55.79, longitude: 49.12 },
    { name: "Новосибирск", latitude: 55.03, longitude: 82.92 },
    { name: "Екатеринбург", latitude: 56.84, longitude: 60.61 },
    { name: "Нижний Новгород", latitude: 56.33, longitude: 44.00 },
    { name: "Самара", latitude: 53.20, longitude: 50.15 },
    { name: "Уфа", latitude: 54.74, longitude: 55.96 },
    { name: "Краснодар", latitude: 45.04, longitude: 38.98 },
    { name: "Владивосток", latitude: 43.12, longitude: 131.89 },
    { name: "Красноярск", latitude: 56.02, longitude: 92.87 },
    { name: "Пермь", latitude: 58.01, longitude: 56.25 },
    { name: "Омск", latitude: 54.99, longitude: 73.37 },
    { name: "Сочи", latitude: 43.59, longitude: 39.72 },
    { name: "Калининград", latitude: 54.71, longitude: 20.51 }
];

let savedCities = [];
let selectedCity = null;
let requestId = 0;

for (const city of cities) {
    const option = document.createElement("option");
    option.value = city.name;
    cityOptions.appendChild(option);
}

function getWeatherDescription(code) {
    if (code === 0) return "Ясно";
    if (code === 1 || code === 2) return "Переменная облачность";
    if (code === 3) return "Пасмурно";
    if (code === 45 || code === 48) return "Туман";
    if (code >= 51 && code <= 57) return "Морось";
    if (code >= 61 && code <= 67) return "Дождь";
    if (code >= 71 && code <= 77) return "Снег";
    if (code >= 80 && code <= 82) return "Ливень";
    if (code === 85 || code === 86) return "Снегопад";
    if (code >= 95) return "Гроза";

    return "Нет данных";
}

async function getWeather(city) {
    const currentRequest = ++requestId;

    cityName.textContent = city.name;
    statusText.textContent = "Загрузка погоды...";
    weatherContent.hidden = true;

    const url = "https://api.open-meteo.com/v1/forecast" +
        `?latitude=${city.latitude}&longitude=${city.longitude}` +
        "&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code" +
        "&daily=temperature_2m_max,temperature_2m_min,weather_code" +
        "&timezone=auto&forecast_days=3&wind_speed_unit=ms";

    try {
        const response = await fetch(url);

        if (!response.ok) {
            throw new Error("Ошибка запроса");
        }

        const data = await response.json();

        if (currentRequest !== requestId) {
            return;
        }

        showWeather(data);

        statusText.textContent = "";
        weatherContent.hidden = false;
    } catch (error) {
        if (currentRequest === requestId) {
            statusText.textContent = "Не удалось загрузить погоду.";
        }
    }
}

function showWeather(data) {
    const current = data.current;
    const daily = data.daily;

    currentWeather.innerHTML = `
        <p>Погода сейчас</p>
        <p class="temperature">${current.temperature_2m}°C</p>
        <p>${getWeatherDescription(current.weather_code)}</p>
        <p>Влажность: ${current.relative_humidity_2m}%</p>
        <p>Ветер: ${current.wind_speed_10m} м/с</p>
    `;

    forecast.innerHTML = "";

    const days = ["Сегодня", "Завтра", "Послезавтра"];

    for (let i = 0; i < 3; i++) {
        forecast.innerHTML += `
            <div class="day">
                <h3>${days[i]}</h3>
                <p>${daily.time[i]}</p>
                <p>Макс: ${daily.temperature_2m_max[i]}°C</p>
                <p>Мин: ${daily.temperature_2m_min[i]}°C</p>
                <p>${getWeatherDescription(daily.weather_code[i])}</p>
            </div>
        `;
    }
}

function showCities() {
    cityList.innerHTML = "";

    for (const city of savedCities) {
        const button = document.createElement("button");

        button.textContent = city.name;

        if (selectedCity === city) {
            button.classList.add("active-city");
        }

        button.addEventListener("click", function () {
            selectCity(city);
        });

        cityList.appendChild(button);
    }
}

function selectCity(city) {
    selectedCity = city;
    showCities();
    getWeather(city);
}

cityForm.addEventListener("submit", function (event) {
    event.preventDefault();

    cityError.textContent = "";

    const name = cityInput.value.trim().toLowerCase();

    const city = cities.find(function (item) {
        return item.name.toLowerCase() === name;
    });

    if (!city) {
        cityError.textContent = "Выберите город из списка.";
        return;
    }

    if (savedCities.some(item => item.name === city.name)) {
        cityError.textContent = "Этот город уже добавлен.";
        return;
    }

    savedCities.push(city);

    cityInput.value = "";

    selectCity(city);
});

cityInput.addEventListener("input", function () {
    cityError.textContent = "";
});

function getLocation() {
    if (!navigator.geolocation) {
        cityError.textContent =
            "Геолокация не поддерживается. Введите город вручную.";
        return;
    }

    if (!selectedCity) {
        statusText.textContent = "Определение местоположения...";
    }

    locationButton.disabled = true;

    navigator.geolocation.getCurrentPosition(
        function (position) {
            const city = {
                name: "Текущее местоположение",
                latitude: position.coords.latitude,
                longitude: position.coords.longitude
            };

            savedCities = savedCities.filter(function (item) {
                return item.name !== "Текущее местоположение";
            });

            savedCities.unshift(city);

            cityError.textContent = "";
            selectCity(city);

            locationButton.disabled = false;
        },
        function () {
            const message =
                "Не удалось определить местоположение. Введите город вручную.";

            if (selectedCity) {
                cityError.textContent = message;
            } else {
                statusText.textContent = message;
            }

            locationButton.disabled = false;
        },
        { timeout: 10000 }
    );
}

locationButton.addEventListener("click", getLocation);

document.getElementById("refresh").disabled = true;

getLocation();
