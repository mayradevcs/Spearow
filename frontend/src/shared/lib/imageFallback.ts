const IGDB_IMAGE = /^https:\/\/images\.igdb\.com\/igdb\/image\/upload\/t_(\w+)\/(\w+)\.jpg$/;
const LOCAL_COPY = "/api/media/igdb/";
const ART_COPY = "/api/media/art/";
const ART_SOURCE = "https://cdn2.steamgriddb.com/";
const PLACEHOLDER = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2 3"><rect width="2" height="3" fill="#1a2030"/></svg>'
)}`;

function recover(image: HTMLImageElement) {
  if (image.srcset) {
    image.removeAttribute("srcset");
    return;
  }

  const [, size, id] = IGDB_IMAGE.exec(image.src) ?? [];
  if (id) {
    image.src = `${LOCAL_COPY}${size}/${id}.webp`;
  } else if ([LOCAL_COPY, ART_COPY, ART_SOURCE].some((origin) => image.src.includes(origin))) {
    image.dataset.broken = "true";
    image.src = PLACEHOLDER;
  }
}

export function installImageFallback() {
  document.addEventListener(
    "error",
    (event) => {
      if (event.target instanceof HTMLImageElement) recover(event.target);
    },
    true
  );
}
