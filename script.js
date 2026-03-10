/**
 * Estação Meteorológica Pessoal - Script de Lógica
 * Desenvolvido para a disciplina Serviços em Nuvem
 */

// CONFIGURAÇÃO DA API
// IMPORTANTE: Insira sua chave API do OpenWeatherMap aqui
const API_KEY = "72b2a1bb7751c31e665fbcbe0dcf6664";
const API_BASE_URL = "https://api.openweathermap.org/data/2.5/weather";
const ICON_BASE_URL = "https://openweathermap.org/img/wn/";

// ELEMENTOS DO DOM
const cityInput = document.getElementById('city-input');
const searchBtn = document.getElementById('search-btn');
const locationBtn = document.getElementById('location-btn');
const weatherDisplay = document.getElementById('weather-display');
const loadingSpinner = document.getElementById('loading-spinner');
const errorMessage = document.getElementById('error-message');
const mapContainer = document.getElementById('map-container');

// VARIÁVEL GLOBAL DO MAPA
let map = null;
let marker = null;

const cityNameEl = document.getElementById('city-name');
const tempEl = document.getElementById('temperature');
const descriptionEl = document.getElementById('weather-description');
const iconEl = document.getElementById('weather-icon');
const humidityEl = document.getElementById('humidity');
const windEl = document.getElementById('wind-speed');

// --- 1. FUNÇÃO PRINCIPAL: BUSCAR CLIMA ---
async function buscarClima(cidade) {
    if (!cidade.trim()) return;

    exibirStatus('loading');

    try {
        const url = `${API_BASE_URL}?q=${encodeURIComponent(cidade)}&appid=${API_KEY}&units=metric&lang=pt_br`;
        const response = await fetch(url);

        // Verificação detalhada da resposta
        if (!response.ok) {
            if (response.status === 401) {
                throw new Error("API Key inválida ou ainda não ativada (pode levar até 2h).");
            } else if (response.status === 404) {
                throw new Error("Cidade não encontrada. Verifique a ortografia.");
            } else if (response.status === 429) {
                throw new Error("Muitas requisições. Tente novamente mais tarde.");
            } else {
                throw new Error(`Erro na API (${response.status}).`);
            }
        }

        const dados = await response.json();

        exibirClima(dados);
        salvarClima(dados);

    } catch (error) {
        // Tratamento de erros de rede ou exceções do código
        console.error("Erro detalhado:", error);

        let mensagemAmigavel = error.message;
        if (error.name === 'TypeError') {
            mensagemAmigavel = "Erro de conexão. Verifique sua internet.";
        }

        exibirStatus('error', mensagemAmigavel);
    }
}

// --- 2. EXIBIR DADOS NA TELA ---
function exibirClima(dados) {
    cityNameEl.textContent = `${dados.name}, ${dados.sys.country}`;
    tempEl.textContent = Math.round(dados.main.temp);
    descriptionEl.textContent = dados.weather[0].description;

    // Ícone da API
    const iconCode = dados.weather[0].icon;
    iconEl.src = `${ICON_BASE_URL}${iconCode}@2x.png`;
    iconEl.alt = dados.weather[0].description;

    // Detalhes extras
    humidityEl.textContent = `${dados.main.humidity}%`;
    windEl.textContent = `${Math.round(dados.wind.speed * 3.6)} km/h`; // Converter m/s para km/h

    exibirStatus('success');
    
    // Atualizar o mapa com as coordenadas da API
    if (dados.coord) {
        atualizarMapa(dados.coord.lat, dados.coord.lon, dados.name);
    }
}

// --- 3. LÓGICA DO MAPA (Leaflet.js) ---
function atualizarMapa(lat, lon, nomeCidade) {
    // Mostrar o container do mapa
    mapContainer.classList.remove('hidden');

    // Se o mapa ainda não foi inicializado
    if (map === null) {
        map = L.map('map').setView([lat, lon], 13);

        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '© OpenStreetMap contributors'
        }).addTo(map);

        marker = L.marker([lat, lon]).addTo(map)
            .bindPopup(`<b>${nomeCidade}</b>`)
            .openPopup();
    } else {
        // Se já existe, apenas atualiza posição e marcador
        map.setView([lat, lon], 13);
        marker.setLatLng([lat, lon]);
        marker.setPopupContent(`<b>${nomeCidade}</b>`).openPopup();
    }

    // Corrige problema de renderização se o container estava oculto
    setTimeout(() => {
        map.invalidateSize();
    }, 400);
}

// --- 3. PERSISTÊNCIA NO LOCALSTORAGE ---
function salvarClima(dados) {
    localStorage.setItem('clima_salvo', JSON.stringify(dados));
}

function carregarClimaSalvo() {
    const dadosSalvos = localStorage.getItem('clima_salvo');
    if (dadosSalvos) {
        try {
            const dados = JSON.parse(dadosSalvos);
            exibirClima(dados);
        } catch (e) {
            console.error("Erro ao ler LocalStorage", e);
        }
    }
}

// --- 4. EXTRAS: GEOLOCALIZAÇÃO ---
async function buscarPorLocalizacao() {
    if (!navigator.geolocation) {
        alert("Seu navegador não suporta geolocalização.");
        return;
    }

    exibirStatus('loading');

    navigator.geolocation.getCurrentPosition(
        async (position) => {
            const { latitude, longitude } = position.coords;
            try {
                const url = `${API_BASE_URL}?lat=${latitude}&lon=${longitude}&appid=${API_KEY}&units=metric&lang=pt_br`;
                const response = await fetch(url);

                if (!response.ok) throw new Error("Erro ao obter clima local");

                const dados = await response.json();
                exibirClima(dados);
                salvarClima(dados);
            } catch (error) {
                exibirStatus('error', "Erro ao buscar clima da sua posição.");
            }
        },
        (error) => {
            exibirStatus('error', "Acesso à localização negado.");
        }
    );
}

// --- UTILITÁRIOS DE INTERFACE ---
function exibirStatus(status, message = "") {
    // Resetar tudo
    loadingSpinner.classList.add('hidden');
    weatherDisplay.classList.add('hidden');
    errorMessage.classList.add('hidden');

    if (status === 'loading') {
        loadingSpinner.classList.remove('hidden');
    } else if (status === 'success') {
        weatherDisplay.classList.remove('hidden');
        // O mapa aparece controlado pela função atualizarMapa
    } else if (status === 'error') {
        errorMessage.textContent = message;
        errorMessage.classList.remove('hidden');
        mapContainer.classList.add('hidden'); // Ocultar mapa em caso de erro
    }
}

// --- EVENT LISTENERS ---
searchBtn.addEventListener('click', () => {
    buscarClima(cityInput.value);
});

cityInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        buscarClima(cityInput.value);
    }
});

locationBtn.addEventListener('click', buscarPorLocalizacao);

// --- INICIALIZAÇÃO ---
window.onload = carregarClimaSalvo;
