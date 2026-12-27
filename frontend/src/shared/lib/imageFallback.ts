const IGDB_IMAGE = /^https:\/\/images\.igdb\.com\/igdb\/image\/upload\/t_(\w+)\/(\w+)\.jpg$/;
const LOCAL_COPY = "/api/media/igdb/";
const PLACEHOLDER = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2 3"><rect width="2" height="3" fill="#1a2030"/></svg>'
)}`;

/**
 * Capa ou banner que não carrega: tenta o tamanho normal, depois a cópia do nosso servidor e, por fim,
 * um quadro liso. `data-broken` marca a imagem que ficou sem nada para mostrar.
 */
function recover(image: HTMLImageElement) {
  if (image.srcset) {
    image.removeAttribute("srcset");
    return;
  }

  const [, size, id] = IGDB_IMAGE.exec(image.src) ?? [];
  if (id) {
    image.src = `${LOCAL_COPY}${size}/${id}.jpg`;
  } else if (image.src.includes(LOCAL_COPY)) {
    image.dataset.broken = "true";
    image.src = PLACEHOLDER;
  }
}

/** Um ouvinte na captura atende o site todo, sem cada tela tratar o erro. */
export function installImageFallback() {
  document.addEventListener(
    "error",
    (event) => {
      if (event.target instanceof HTMLImageElement) recover(event.target);
    },
    true
  );
}
