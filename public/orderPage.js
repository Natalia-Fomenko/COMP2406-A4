/* ======================
   ORDER PAGE OVERVIEW
====================== */
// This file controls the order page only.
// The order page provides the basicServices data used to build the
// service dropdown and order summary.
// The initialization block below only runs when the order page elements exist.

/* ======================
   DOM ELEMENT REFERENCES
====================== */
const serviceDropdownElement = document.getElementById('dropdown');
const serviceInformationSection = document.getElementById('serviceInfo');
const genreButtonBar = document.getElementById('genreBar');
const movieListHeader = document.getElementById('movieHeader');
const movieListElement = document.getElementById('movieList');
const orderListElement = document.getElementById('orderList');
const orderSummaryElement = document.getElementById('orderSummary');

/* ======================
   CONSTANTS
====================== */
const TAX_RATE = 0.13;

/* ======================
   APPLICATION STATE
====================== */
const order = { movies: {} };
const selectedMovieIds = new Set();
const serviceById = {};
let movieById = {};

// Order totals used when submitting the order
let subtotal = 0;
let tax = 0;
let total = 0;

/* ======================
   HELPERS
====================== */
// Returns one flat array containing all movies across all genres for a service.
function getAllMovies(service) {
    return Object.values(service.genres).flat();
}

/* ======================
   INIT
====================== */
if (serviceDropdownElement && typeof basicServices !== "undefined") {
    basicServices.forEach(service => {
        serviceById[String(service.id)] = service;
    });

    serviceDropdownElement.onchange = handleServiceSelectionChange;

    rebuildOrderList();
    updateOrderSummary();
}

/* ======================
   SERVICE SELECTION
====================== */
// Updates the movie selection icons to match the current order.
function syncIcons() {
    document.querySelectorAll('img[data-movie-id]').forEach(img => {
        const id = Number(img.dataset.movieId);
        img.src = `/images/${selectedMovieIds.has(id) ? 'selected.svg' : 'unselected.svg'}`;
    });
}

// Handles changes to the selected streaming service
// and loads that service's full data from the server.
async function handleServiceSelectionChange(event) {
    resetServiceUserInterface();

    if (!event.target.value) return;

    const serviceId = event.target.value;

    try {
        const res = await fetch(`/services/${serviceId}`, {
            headers: {
                "Accept": "application/json"
            }
        });

        const service = await res.json();

        renderServiceInformation(service);
        renderGenreButtons(service);
        buildMovieLookup(service);

    } catch (err) {
        console.error("Failed to fetch service:", err);
    }
}

// Builds a lookup table so movies can be found quickly by id.
function buildMovieLookup(service) {
    movieById = {};
    getAllMovies(service).forEach(movie => {
        movieById[movie.id] = {
            movie,
            serviceId: service.id
        };
    });
}

/* ======================
   RENDERING
====================== */
// Shows the selected service's name, minimum order, and service fee.
function renderServiceInformation(service) {
    serviceInformationSection.innerHTML = `
        <h2>${service.name}</h2>
        <p>Minimum order: $${service.minOrder.toFixed(2)}</p>
        <p>Service fee: $${service.serviceFee.toFixed(2)}</p>
    `;
}

// Creates the genre buttons for the selected service.
function renderGenreButtons(service) {
    genreButtonBar.innerHTML = '';

    const label = document.createElement('label');
    label.classList.add('form-label');

    const strong = document.createElement('strong');
    strong.textContent = 'Select a genre:';
    label.appendChild(strong);

    genreButtonBar.appendChild(label);

    const buttonContainer = document.createElement('div');
    const genres = ['All', ...Object.keys(service.genres)];

    genres.forEach(g => {
        const btn = document.createElement('button');
        btn.textContent = g;
        btn.onclick = () => renderMovies(service, g);
        buttonContainer.appendChild(btn);
    });

    genreButtonBar.appendChild(buttonContainer);
}

// Displays the movies for the selected genre.
function renderMovies(service, genre) {
    movieListElement.innerHTML = '';
    movieListHeader.textContent = `${genre} Movies`;

    const movies = genre === 'All'
        ? getAllMovies(service)
        : service.genres[genre] || [];
    
    if (movies.length === 0) {
        const li = document.createElement('li');
        li.textContent = 'No movies in this genre.';
        movieListElement.appendChild(li);
        return;
    }

    movies.forEach(movie => {
        const selected = selectedMovieIds.has(movie.id);

        const li = document.createElement('li');
        li.innerHTML = `
            <p>
                ${movie.title} (${movie.year})<br>
                ${movie.description}<br>
                $${movie.price.toFixed(2)}
            </p>
            <img
                src="/images/${selected ? 'selected.svg' : 'unselected.svg'}"
                data-movie-id="${movie.id}"
            >
        `;

        li.querySelector('img').onclick =
            () => toggleMovie(movie.id);

        movieListElement.appendChild(li);
    });

    syncIcons();
}

/* ======================
   ORDER LOGIC
====================== */
// Adds or removes a movie from the order and updates the page.
function toggleMovie(id) {
    if (selectedMovieIds.has(id)) {
        if (!confirm("Remove this movie?")) return;
        removeMovie(id);
    } else {
        addMovie(id);
    }

    rebuildOrderList();
    updateOrderSummary();
    syncIcons();
}

// Adds a movie to the current order.
function addMovie(movieId) {
    const entry = movieById[movieId];
    if (!entry) return;

    const serviceId = String(entry.serviceId);
    order.movies[serviceId] ??= [];

    if (!order.movies[serviceId].some(m => m.id === movieId)) {
        order.movies[serviceId].push(entry.movie);
    }

    selectedMovieIds.add(movieId);
}

// Removes a movie from the current order.
function removeMovie(movieId) {
    for (const serviceId in order.movies) {
        order.movies[serviceId] =
            order.movies[serviceId].filter(m => m.id !== movieId);

        if (order.movies[serviceId].length === 0) {
            delete order.movies[serviceId];
        }
    }
    selectedMovieIds.delete(movieId);
}

/* ======================
   ORDER UI
====================== */
// Rebuilds the visible list of movies currently in the order.
function rebuildOrderList() {
    orderListElement.innerHTML = '';

    Object.values(order.movies).forEach(movies => {
        movies.forEach(movie => {
            const li = document.createElement('li');
            li.innerHTML = `
                ${movie.title} - $${movie.price.toFixed(2)}
                <img src="/images/remove.svg">
            `;

            li.querySelector('img').onclick =
                () => toggleMovie(movie.id);

            orderListElement.appendChild(li);
        });
    });

    syncIcons();
}

/* ======================
   SUMMARY
====================== */
// Recalculates and displays the current order totals and warnings.
function updateOrderSummary() {
    if (!orderSummaryElement) return;

    orderSummaryElement.innerHTML = '';

    let movieSubtotal = 0;
    let serviceFeeTotal = 0;
    const warnings = [];
    const servicesWithFee = new Set();

    for (const serviceId in order.movies) {
        const service = serviceById[serviceId];
        if (!service) continue;

        const movies = order.movies[serviceId];
        if (!movies || movies.length === 0) continue;

        const serviceMovieTotal =
            movies.reduce((sum, m) => sum + m.price, 0);

        movieSubtotal += serviceMovieTotal;

        if (!servicesWithFee.has(service.id)) {
            serviceFeeTotal += service.serviceFee;
            servicesWithFee.add(service.id);

            orderSummaryElement.innerHTML += `
                <p>${service.name} service fee:
                $${service.serviceFee.toFixed(2)}</p>
            `;
        }

        if (serviceMovieTotal > 0 && serviceMovieTotal < service.minOrder) {
            const remaining =
                (service.minOrder - serviceMovieTotal).toFixed(2);

            warnings.push(
                `Add $${remaining} more from ${service.name} to reach the minimum order.`
            );
        }
    }

    if (movieSubtotal === 0) return;

    const feeText =
        Array.from(servicesWithFee)
            .map(id => `$${serviceById[String(id)].serviceFee.toFixed(2)}`)
            .join(' + ');

    orderSummaryElement.innerHTML += `
        <p>
            <strong>Total service fees:</strong>
            (${feeText}) =
            $${serviceFeeTotal.toFixed(2)}
        </p>
    `;

    subtotal = movieSubtotal + serviceFeeTotal;
    tax = Math.round(subtotal * TAX_RATE * 100) / 100;
    total = subtotal + tax;

    orderSummaryElement.innerHTML += `
        <hr>
        <p>Subtotal: $${subtotal.toFixed(2)}</p>
        <p>Tax (13%): $${tax.toFixed(2)}</p>
        <p><strong>Total: $${total.toFixed(2)}</strong></p>
    `;

    warnings.forEach(w => {
        orderSummaryElement.innerHTML +=
            `<p class="warning">${w}</p>`;
    });

    if (warnings.length > 0) return;

    const btn = document.createElement('button');
    btn.textContent = "Submit Order";
    btn.onclick = submitOrder;
    orderSummaryElement.appendChild(btn);
}

/* ======================
   SUBMIT ORDER
====================== */
// Creates and submits the hidden form used to place the order.
function submitOrder() {
    if (Object.keys(order.movies).length === 0) {
        alert("Order cannot be empty");
        return;
    }

    const form = document.createElement("form");
    form.method = "POST";
    form.action = "/submit-order";

    // Adds a hidden input field to the form before submission.
    function addField(name, value) {
        const input = document.createElement("input");
        input.type = "hidden";
        input.name = name;
        input.value = value;
        form.appendChild(input);
    }

    addField("movies", JSON.stringify(order.movies));

    addField("fees", JSON.stringify(
        Object.fromEntries(
            Object.keys(order.movies).map(serviceId => [
                serviceById[serviceId].name,
                serviceById[serviceId].serviceFee
            ])
        )
    ));

    addField("subtotal", subtotal);
    addField("tax", tax);
    addField("total", total);

    document.body.appendChild(form);
    form.submit(); 
}

/* ======================
   RESET UI
====================== */
// Clears the current service info, genre buttons, and movie list.
function resetServiceUserInterface() {
    serviceInformationSection.innerHTML = '';
    genreButtonBar.innerHTML = '';
    movieListElement.innerHTML = '';
    movieListHeader.textContent = "Movies";
}