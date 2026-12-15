
const cityName = document.getElementById("city-name");
const status = document.getElementById("status");
const weatherContent = document.getElementById("weather-content");
const currentWeather = document.querySelector(".current-weather");
const forecast = document.querySelector(".forecast");
const locationButton = document.getElementById("location");

// Описание погодных условий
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

// Получение погоды через API
async function getWeather(latitude, longitude, name) {
    cityName.textContent = name;
    status.textContent = "Загрузка погоды...";
    weatherContent.hidden = true;

    const url = "https://api.open-meteo.com/v1/forecast" +
        `?latitude=${latitude}&longitude=${longitude}` +
        "&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code" +
        "&daily=temperature_2m_max,temperature_2m_min,weather_code" +
        "&timezone=auto&forecast_days=3&wind_speed_unit=ms";

    try {
        const response = await fetch(url);

        if (!response.ok) {
            throw new Error("Ошибка запроса");
        }

        const data = await response.json();

        showWeather(data);

        status.textContent = "";
        weatherContent.hidden = false;
    } catch (error) {
        status.textContent = "Не удалось загрузить погоду.";
    }
}

// Отображение погоды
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

// Получение геолокации
function getLocation() {
    if (!navigator.geolocation) {
        status.textContent = "Геолокация не поддерживается браузером.";
        return;
    }

    status.textContent = "Определение местоположения...";
    locationButton.disabled = true;

    navigator.geolocation.getCurrentPosition(
        async function (position) {
            const latitude = position.coords.latitude;
            const longitude = position.coords.longitude;

            await getWeather(
                latitude,
                longitude,
                "Текущее местоположение"
            );

            locationButton.disabled = false;
        },
        function () {
            status.textContent =
                "Не удалось определить местоположение. Введите город вручную.";

            locationButton.disabled = false;
        },
        { timeout: 10000 }
    );
}

locationButton.addEventListener("click", getLocation);

// Временно отключаем еще не реализованные функции
document.getElementById("refresh").disabled = true;

document.getElementById("city-form").addEventListener("submit", function (event) {
    event.preventDefault();
});

// Запрос геолокации при открытии страницы
getLocation();
