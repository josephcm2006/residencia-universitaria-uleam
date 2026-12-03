/**
 * Controla el filtrado interactivo de tarjetas de incidencias en `/mis-solicitudes`.
 */
const buttons = document.querySelectorAll('.filter-btn');
const items = document.querySelectorAll('.incidencia-item-card');

buttons.forEach((btn) => {
  btn.addEventListener('click', () => {
    buttons.forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');

    const filter = btn.getAttribute('data-filter');

    items.forEach((item) => {
      const estado = item.getAttribute('data-estado');
      if (item instanceof HTMLElement) {
        item.style.display = filter === 'all' || estado === filter ? 'block' : 'none';
      }
    });
  });
});
