// --- 1. تعريف المتغيرات والعناصر ---
const ddlUnits = document.querySelector("#ddlUnits") || document.querySelector("#ddlunits");
const ddlDay = document.querySelector("#hourlyDay"); 
const txtSearch = document.querySelector("#search") || document.querySelector("#txtSearch");
const btnSearch = document.querySelector(".hero__button") || document.querySelector("#btnSearch");

const dvCityCountry = document.querySelector("#dvCityCountry");
const dvCurrDate = document.querySelector("#dvCurrDate");
const dvCurrTemp = document.querySelector("#dvCurrTemp");
const pFeelsLike = document.querySelector("#pHfeelsLike") || document.querySelector("#pFeelsLike");
const pHumidity = document.querySelector("#pHhumidity") || document.querySelector("#pHumidity");
const pWind = document.querySelector("#pwind") || document.querySelector("#pWind");
const pPrecipitation = document.querySelector("#pPerecipitation") || document.querySelector("#pPrecipitation");

let cityName, countryName, weatherData;

// --- 2. الدالة العامة لإضافة العناصر (UI Builder) ---
function addWeatherElement(tag, className, content, weatherCodeName, parentElement, position) {
    if (!parentElement) return;

    const newElement = document.createElement(tag);
    newElement.setAttribute("class", className);

    if (content !== "") {
        // استخدام &deg; لعلامة الدرجة لو موجودة في النص
        newElement.innerHTML = content; 
    }

    if (tag === "img") {
        newElement.setAttribute("src", `/assets/images/icon-${weatherCodeName}.webp`);
        newElement.setAttribute("alt", weatherCodeName);
        // الأيقونة في الساعات تكون أصغر (40px) وفي الأيام (320px أو حسب الـ CSS)
        const size = className.includes("hourly") ? "40" : "80"; 
        newElement.setAttribute("width", size);
        newElement.setAttribute("height", size);
    }

    parentElement.insertAdjacentElement(position, newElement);
}

// --- 3. جلب بيانات الموقع (Geocoding) ---
async function getGeoData() {
    let search = txtSearch.value || "Cairo, Egypt";

    const url = `https://nominatim.openstreetmap.org/search?q=${search}&format=jsonv2&addressdetails=1`;
    try {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`Geo Status: ${response.status}`);

        const result = await response.json();
        if (result.length === 0) return alert("The place does not exist, try again!");

        let lat = result[0].lat;
        let lon = result[0].lon;

        loadLocationData(result);
        getWeatherData(lat, lon);
    } catch (error) {
        console.error("Geo Error: " + error.message);
    }
}

function loadLocationData(locationData) {
    let location = locationData[0].address;
    cityName = location.city || location.town || location.village || "Unknown";
    countryName = location.country_code.toUpperCase();

    let dateOptions = { year: "numeric", month: "short", day: "numeric", weekday: "long" };
    let currDate = new Intl.DateTimeFormat("en-US", dateOptions).format(new Date());

    dvCityCountry.textContent = `${cityName}, ${countryName}`;
    dvCurrDate.textContent = currDate;
}

// --- 4. جلب بيانات الطقس (Weather API) ---
async function getWeatherData(lat, lon) {
    let tempUnit = ddlUnits.value === "F" ? "fahrenheit" : "celsius";
    let windUnit = ddlUnits.value === "F" ? "mph" : "kmh";
    let precipUnit = ddlUnits.value === "F" ? "inch" : "mm";

    const url = `https://api.open-meteo.com/v1/forecast?
    latitude=${lat}&
    longitude=${lon}&
    daily=weather_code,
    temperature_2m_max,
    temperature_2m_min&hourly=temperature_2m,
    weather_code&current=temperature_2m,
    relative_humidity_2m,apparent_temperature,
    weather_code,precipitation,
    wind_speed_10m&wind_speed_unit=${windUnit}&
    temperature_unit=${tempUnit}&
    precipitation_unit=${precipUnit}&
    timezone=auto`.replace(/\s/g, "");

    try {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`Weather Status: ${response.status}`);

        weatherData = await response.json();
        
        loadCurrentWeather();
        loadDailyForecast();
        loadHourlyForecast();
    } catch (error) {
        console.error("Weather Error: " + error.message);
    }
}

// --- 5. عرض الطقس الحالي ---
function loadCurrentWeather() {
    dvCurrTemp.innerHTML = `${Math.round(weatherData.current.temperature_2m)}&deg;`;
    pFeelsLike.innerHTML = `${Math.round(weatherData.current.apparent_temperature)}&deg;`;
    pHumidity.textContent = `${weatherData.current.relative_humidity_2m}%`;
    pWind.textContent = `${weatherData.current.wind_speed_10m} ${weatherData.current_units.wind_speed_10m}`.replace("mp/h","mph");
    pPrecipitation.textContent = `${weatherData.current.precipitation} ${weatherData.current_units.precipitation}`;
}

// --- 6. عرض توقعات الـ 7 أيام ---
function loadDailyForecast() {
    let daily = weatherData.daily;
    for (let i = 0; i < 7; i++) {
        let date = new Date(daily.time[i]);
        let dayOfWeek = new Intl.DateTimeFormat("en-US", { weekday: "short" }).format(date);
        let dvForecastDay = document.querySelector(`#dvForecastDay${i + 1}`);
        
        if (!dvForecastDay) continue;

        dvForecastDay.innerHTML = ""; 

        addWeatherElement("p", "daily__day-title", dayOfWeek, "", dvForecastDay, "afterbegin");
        addWeatherElement("img", "daily__day-icon", "", getWeatherCodeName(daily.weather_code[i]), dvForecastDay, "beforeend");
        
        const tempsDiv = document.createElement("div");
        tempsDiv.className = "daily__day-temps";
        dvForecastDay.appendChild(tempsDiv);

        addWeatherElement("p", "daily__day-high", Math.round(daily.temperature_2m_max[i]) + "&deg;", "", tempsDiv, "beforeend");
        addWeatherElement("p", "daily__day-low", Math.round(daily.temperature_2m_min[i]) + "&deg;", "", tempsDiv, "beforeend");
    }
}

// --- 7. عرض توقعات الساعات (8 ساعات فقط) ---
function loadHourlyForecast() {
    const hourlyParent = document.querySelector(".hourly__hours");
    if (!hourlyParent) return;

    hourlyParent.innerHTML = ""; 

    let dayIndex = parseInt(ddlDay.value, 10) || 0;
    
    // تحديد ساعة البداية: لو النهاردة نبدأ من دلوقت، لو يوم تاني نبدأ من أوله
    let startHour;
    if (dayIndex === 0) {
        startHour = new Date().getHours(); 
    } else {
        startHour = 24 * dayIndex;
    }

    // عرض 8 ساعات كحد أقصى أو لنهاية اليوم المختار
    let endHour = Math.min(startHour + 8, 24 * (dayIndex + 1));

    for (let h = startHour; h < endHour; h++) {
        let weatherCodeName = getWeatherCodeName(weatherData.hourly.weather_code[h]);
        let temp = Math.round(weatherData.hourly.temperature_2m[h]) + "&deg;";
        let hourLabel = new Date(weatherData.hourly.time[h]).toLocaleString("en-US", { 
            hour: "numeric", 
            hour12: true 
        });

        const hourDiv = document.createElement("div");
        hourDiv.className = "hourly__hour";
        
        addWeatherElement("img", "hourly__hour-icon", "", weatherCodeName, hourDiv, "afterbegin");
        addWeatherElement("p", "hourly__hour-time", hourLabel, "", hourDiv, "beforeend");
        addWeatherElement("p", "hourly__hour-temp", temp, "", hourDiv, "beforeend");

        hourlyParent.appendChild(hourDiv);
    }
}

// --- 8. تحويل أكواد الطقس لأسماء صور ---
function getWeatherCodeName(code) {
    const codes = {
        0: "sunny", 1: "partly-cloudy", 2: "partly-cloudy", 3: "overcast",
        45: "fog", 48: "fog", 51: "drizzle", 53: "drizzle", 55: "drizzle",
        61: "rain", 63: "rain", 65: "rain", 80: "rain", 81: "rain", 82: "rain",
        71: "snow", 73: "snow", 75: "snow", 95: "storm", 96: "storm", 99: "storm"
    };
    return codes[code] || "sunny";
}

// --- 9. ملء قائمة الأيام في السلكت ---
function populateDayOfWeek() {
    ddlDay.innerHTML = ""; 
    let currDate = new Date();
    for (let i = 0; i < 7; i++) {
        let dayName = (i === 0) ? "Today" : new Intl.DateTimeFormat("en-US", { weekday: "long" }).format(currDate);
        const option = document.createElement("option");
        option.value = i;
        option.textContent = dayName;
        ddlDay.appendChild(option);
        currDate.setDate(currDate.getDate() + 1);
    }
}

// --- 10. التشغيل الأولي و الـ Events ---
populateDayOfWeek();
getGeoData();

btnSearch.addEventListener("click", getGeoData);
ddlUnits.addEventListener("change", getGeoData);
ddlDay.addEventListener("change", loadHourlyForecast);

txtSearch.addEventListener("keypress", (e) => {
    if (e.key === "Enter") getGeoData();
});