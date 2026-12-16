
const cityName = document.getElementById("city-name");
const statusText = document.getElementById("status");
const weatherContent = document.getElementById("weather-content");
const currentWeather = document.querySelector(".current-weather");
const forecast = document.querySelector(".forecast");
const locationButton = document.getElementById("location");
const refreshButton = document.getElementById("refresh");

const cityList = document.getElementById("city-list");
const cityForm = document.getElementById("city-form");
const cityInput = document.getElementById("city-input");
const cityError = document.getElementById("city-error");
const cityOptions = document.getElementById("cities");

let foundCities = [];
let searchTimer;
let searchId = 0;

let savedCities = [];
let selectedCity = null;
let requestId = 0;

const weatherCache = new Map();

async function searchCities(name, currentSearch) {
    const url = "https://geocoding-api.open-meteo.com/v1/search" +
        `?name=${encodeURIComponent(name)}` +
        "&count=10&language=ru&format=json";

    try {
        const response = await fetch(url, {
            signal: AbortSignal.timeout(15000)
        });

        if (!response.ok) {
            throw new Error("Ошибка запроса");
        }

        const data = await response.json();

        if (currentSearch !== searchId) {
            return;
        }

        foundCities = (data.results || []).filter(function (city) {
            return city.feature_code?.startsWith("PPL");
        }).map(function (city) {
            return {
                id: city.id,
                name: [city.name, city.admin1, city.country]
                    .filter(Boolean).join(", "),
                latitude: city.latitude,
                longitude: city.longitude
            };
        });

        cityOptions.innerHTML = "";

        for (const city of foundCities) {
            const option = document.createElement("option");
            option.value = city.name;
            cityOptions.appendChild(option);
        }

        if (foundCities.length === 0) {
            cityError.textContent = "Город не найден.";
        } else {
            cityError.textContent = "";
        }
    } catch (error) {
        if (currentSearch === searchId) {
            cityError.textContent = "Не удалось выполнить поиск городов.";
        }
    }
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

function getWeatherIcon(code) {
    if (code === 0) return "☀️";
    if (code === 1 || code === 2) return "🌤️";
    if (code === 3) return "☁️";
    if (code === 45 || code === 48) return "🌫️";
    if (code >= 51 && code <= 57) return "🌦️";
    if (code >= 61 && code <= 67) return "🌧️";
    if (code >= 71 && code <= 77) return "❄️";
    if (code >= 80 && code <= 82) return "🌧️";
    if (code === 85 || code === 86) return "🌨️";
    if (code >= 95) return "⛈️";

    return "🌡️";
}

async function fetchWeather(city) {
    const url = "https://api.open-meteo.com/v1/forecast" +
        `?latitude=${city.latitude}&longitude=${city.longitude}` +
        "&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code" +
        "&daily=temperature_2m_max,temperature_2m_min,weather_code" +
        "&timezone=auto&forecast_days=3&wind_speed_unit=ms";

    const response = await fetch(url, {
        cache: "no-store",
        signal: AbortSignal.timeout(15000)
    });

    if (!response.ok) {
        throw new Error("Ошибка запроса");
    }

    return await response.json();
}

async function getWeather(city, updateAll = false) {
    const currentRequest = ++requestId;

    cityName.textContent = city.name;
    statusText.textContent = "Загрузка погоды...";
    weatherContent.hidden = true;
    refreshButton.disabled = true;

    try {
        let hasErrors = false;

        if (updateAll) {
            weatherCache.clear();

            const cities = [...savedCities];

            const results = await Promise.allSettled(
                cities.map(item => fetchWeather(item))
            );

            if (currentRequest !== requestId) {
                return;
            }

            results.forEach(function (result, index) {
                if (result.status === "fulfilled") {
                    weatherCache.set(cities[index], result.value);
                } else {
                    hasErrors = true;
                }
            });
        } else if (!weatherCache.has(city)) {
            const data = await fetchWeather(city);

            if (currentRequest !== requestId) {
                return;
            }

            weatherCache.set(city, data);
        }

        if (!weatherCache.has(city)) {
            throw new Error("Ошибка загрузки");
        }

        showWeather(weatherCache.get(city));

        weatherContent.hidden = false;

        statusText.textContent = hasErrors
            ? "Не удалось обновить погоду для некоторых городов."
            : "Погода успешно загружена.";

    } catch (error) {
        if (currentRequest === requestId) {
            statusText.textContent =
                "Не удалось загрузить погоду. Попробуйте обновить данные.";
        }
    } finally {
        if (currentRequest === requestId) {
            refreshButton.disabled = false;
        }
    }
}

function showWeather(data) {
    const current = data.current;
    const daily = data.daily;

    currentWeather.innerHTML = `
        <p>Погода сейчас</p>

        <div class="current-main">
            <p class="temperature">${Math.round(current.temperature_2m)}°C</p>
            <span class="weather-icon">
                ${getWeatherIcon(current.weather_code)}
            </span>
        </div>

        <p>${getWeatherDescription(current.weather_code)}</p>

        <div class="weather-details">
            <p>Влажность: ${current.relative_humidity_2m}%</p>
            <p>Ветер: ${current.wind_speed_10m} м/с</p>
        </div>
    `;

    forecast.innerHTML = "";

    const days = ["Сегодня", "Завтра", "Послезавтра"];

    for (let i = 0; i < 3; i++) {
        forecast.innerHTML += `
            <div class="day">
                <h3>${days[i]}</h3>
                <p class="day-date">${daily.time[i].split("-").reverse().join(".")}</p>
                <p class="day-icon">${getWeatherIcon(daily.weather_code[i])}</p>
                <p class="max-temp">${Math.round(daily.temperature_2m_max[i])}°C</p>
                <p class="min-temp">Мин: ${Math.round(daily.temperature_2m_min[i])}°C</p>
                <p>${getWeatherDescription(daily.weather_code[i])}</p>
            </div>
        `;
    }
}

function showCities() {
    cityList.innerHTML = "";

    for (const city of savedCities) {
        const row = document.createElement("div");
        row.className = "city-row";

        const button = document.createElement("button");
        button.textContent = city.name;

        if (selectedCity === city) {
            button.classList.add("active-city");
        }

        button.addEventListener("click", function () {
            selectCity(city);
        });

        const deleteButton = document.createElement("button");
        deleteButton.textContent = "×";
        deleteButton.className = "delete-city";
        deleteButton.setAttribute("aria-label", "Удалить " + city.name);

        deleteButton.addEventListener("click", function () {
            removeCity(city);
        });

        row.appendChild(button);
        row.appendChild(deleteButton);

        cityList.appendChild(row);
    }
}

function removeCity(city) {
    savedCities = savedCities.filter(item => item !== city);

    weatherCache.delete(city);

    if (selectedCity === city) {
        if (savedCities.length > 0) {
            selectCity(savedCities[0]);
        } else {
            requestId++;
            selectedCity = null;

            cityName.textContent = "Прогноз погоды";
            statusText.textContent = "Добавьте город для просмотра погоды.";
            weatherContent.hidden = true;
            refreshButton.disabled = true;

            showCities();
            saveData();
        }
    } else {
        showCities();
        saveData();
    }
}

function saveData() {
    const data = {
        cities: savedCities,
        selectedCity: selectedCity ? selectedCity.name : null
    };

    try {
        localStorage.setItem("weatherData", JSON.stringify(data));
    } catch (error) {
        cityError.textContent = "Не удалось сохранить города.";
    }
}

function loadData() {
    try {
        const data = localStorage.getItem("weatherData");

        if (data) {
            const parsedData = JSON.parse(data);

            if (Array.isArray(parsedData.cities)) {
                savedCities = parsedData.cities.filter(function (city) {
                    return city &&
                        typeof city.name === "string" &&
                        Number.isFinite(city.latitude) &&
                        Number.isFinite(city.longitude);
                });

                selectedCity = savedCities.find(function (city) {
                    return city.name === parsedData.selectedCity;
                });

                if (!selectedCity) {
                    selectedCity = savedCities[0] || null;
                }

                if (selectedCity) {
                    selectCity(selectedCity, true);
                } else {
                    showCities();
                    statusText.textContent =
                        "Добавьте город для просмотра погоды.";
                }

                return;
            }
        }
    } catch (error) {
        savedCities = [];
        selectedCity = null;
    }

    getLocation();
}

function selectCity(city, updateAll = false) {
    selectedCity = city;
    showCities();
    saveData();
    getWeather(city, updateAll);
}

cityInput.addEventListener("input", function () {
    cityError.textContent = "";

    clearTimeout(searchTimer);

    const currentSearch = ++searchId;
    const name = cityInput.value.trim();

    if (foundCities.some(city => city.name === name)) {
        return;
    }

    foundCities = [];
    cityOptions.innerHTML = "";

    if (name.length < 2) {
        return;
    }

    searchTimer = setTimeout(function () {
        searchCities(name, currentSearch);
    }, 350);
});

cityForm.addEventListener("submit", function (event) {
    event.preventDefault();

    cityError.textContent = "";

    const name = cityInput.value.trim().toLowerCase();

    const city = foundCities.find(function (item) {
        return item.name.toLowerCase() === name;
    });

    if (!city) {
        cityError.textContent = "Выберите существующий город из списка.";
        return;
    }

    if (savedCities.some(item => item.id === city.id ||
        item.name === city.name)) {
        cityError.textContent = "Этот город уже добавлен.";
        return;
    }

    savedCities.push(city);

    cityInput.value = "";
    cityOptions.innerHTML = "";
    foundCities = [];

    clearTimeout(searchTimer);
    searchId++;

    selectCity(city);
});

function getLocation() {
    if (!navigator.geolocation) {
        cityError.textContent =
            "Геолокация не поддерживается. Введите город вручную.";

        if (!selectedCity) {
            statusText.textContent = "Выберите город для просмотра погоды.";
        }

        return;
    }

    cityError.textContent = "";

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
        function (error) {
            let message;

            if (error.code === 1) {
                message = "Доступ к геолокации запрещен.";
            } else if (error.code === 2) {
                message = "Местоположение недоступно.";
            } else {
                message = "Превышено время ожидания геолокации.";
            }

            cityError.textContent = message + " Введите город вручную.";

            if (!selectedCity) {
                statusText.textContent = "Выберите город для просмотра погоды.";
            }

            locationButton.disabled = false;
        },
        { timeout: 20000 }
    );
}

locationButton.addEventListener("click", getLocation);

refreshButton.disabled = true;

refreshButton.addEventListener("click", function () {
    if (selectedCity) {
        getWeather(selectedCity, true);
    }
});

loadData();
