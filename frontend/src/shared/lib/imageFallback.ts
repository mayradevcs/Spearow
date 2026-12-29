const IGDB_IMAGE = /^https:\/\/images\.igdb\.com\/igdb\/image\/upload\/t_(\w+)\/(\w+)\.jpg$/;
const LOCAL_COPY = "/api/media/igdb/";
const STEAMGRID_IMAGE = /^https:\/\/cdn2\.steamgriddb\.com\/hero\/([\w-]+\.(?:png|jpg|jpeg|webp))$/;
const STEAMGRID_COPY = "/api/media/steamgrid/";
const PLACEHOLDER = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2 3"><rect width="2" height="3" fill="#1a2030"/></svg>'
)}`;

function recover(image: HTMLImageElement) {
  if (image.srcset) {
    image.removeAttribute("srcset");
    return;
  }

  const [, size, id] = IGDB_IMAGE.exec(image.src) ?? [];
  const [, hero] = STEAMGRID_IMAGE.exec(image.src) ?? [];
  if (id) {
    image.src = `${LOCAL_COPY}${size}/${id}.jpg`;
  } else if (hero) {
    image.src = `${STEAMGRID_COPY}${hero}`;
  } else if (image.src.includes(LOCAL_COPY) || image.src.includes(STEAMGRID_COPY)) {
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
