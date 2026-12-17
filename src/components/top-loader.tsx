// Page-navigation progress bar (port of nextjs-toploader 3.x, MIT): starts on same-site link clicks and finishes
// when the history changes (pushState / replaceState / popstate).
import NProgress from "nprogress";
import { useEffect } from "react";

type TopLoaderProps = {
  color?: string;
  height?: number;
  showSpinner?: boolean;
  crawl?: boolean;
  crawlSpeed?: number;
  initialPosition?: number;
  easing?: string;
  speed?: number;
  shadow?: string | false;
  template?: string;
  zIndex?: number;
  showAtBottom?: boolean;
  showForHashAnchor?: boolean;
  nonce?: string;
};

const DEFAULT_TEMPLATE =
  '<div class="bar" role="bar"><div class="peg"></div></div><div class="spinner" role="spinner"><div class="spinner-icon"></div></div>';

const toAbsoluteURL = (url: string) => new URL(url, window.location.href).href;

/** Same page except for the hash. */
function isHashAnchor(currentUrl: string, newUrl: string) {
  const current = new URL(toAbsoluteURL(currentUrl));
  const next = new URL(toAbsoluteURL(newUrl));
  return current.href.split("#")[0] === next.href.split("#")[0];
}

function isSameHostName(currentUrl: string, newUrl: string) {
  const current = new URL(toAbsoluteURL(currentUrl));
  const next = new URL(toAbsoluteURL(newUrl));
  return current.hostname.replace(/^www\./, "") === next.hostname.replace(/^www\./, "");
}

function isAnchorOfCurrentUrl(currentUrl: string, newUrl: string) {
  const current = new URL(currentUrl);
  const next = new URL(newUrl);
  if (current.hostname === next.hostname && current.pathname === next.pathname && current.search === next.search) {
    const currentHash = current.hash;
    const nextHash = next.hash;
    return currentHash !== nextHash && current.href.replace(currentHash, "") === next.href.replace(nextHash, "");
  }
  return false;
}

function findClosestAnchor(element: HTMLElement | null) {
  while (element && element.tagName.toLowerCase() !== "a") {
    element = element.parentElement;
  }
  return element as HTMLAnchorElement | null;
}

export function TopLoader({
  color,
  height,
  showSpinner,
  crawl,
  crawlSpeed,
  initialPosition,
  easing,
  speed,
  shadow,
  template,
  zIndex = 1600,
  showAtBottom = false,
  showForHashAnchor = true,
  nonce
}: TopLoaderProps) {
  const barColor = color ?? "#29d";
  const boxShadow =
    shadow || shadow === undefined
      ? shadow
        ? `box-shadow:${shadow}`
        : `box-shadow:0 0 10px ${barColor},0 0 5px ${barColor}`
      : "";

  useEffect(() => {
    NProgress.configure({
      showSpinner: showSpinner ?? true,
      trickle: crawl ?? true,
      trickleSpeed: crawlSpeed ?? 200,
      minimum: initialPosition ?? 0.08,
      easing: easing ?? "ease",
      speed: speed ?? 200,
      template: template ?? DEFAULT_TEMPLATE
    });

    const htmlElements = document.querySelectorAll("html");
    const removeBusyClass = () => htmlElements.forEach(element => element.classList.remove("nprogress-busy"));

    function handleClick(event: MouseEvent) {
      try {
        const anchor = findClosestAnchor(event.target as HTMLElement);
        const newUrl = anchor?.href;
        if (!anchor || !newUrl) return;
        const currentUrl = window.location.href;
        const opensElsewhere = anchor.target !== "";
        const isSpecialScheme = ["tel:", "mailto:", "sms:", "blob:", "download:"].some(scheme => newUrl.startsWith(scheme));
        if (!isSameHostName(window.location.href, anchor.href)) return;
        const isAnchor = isAnchorOfCurrentUrl(currentUrl, newUrl) || isHashAnchor(window.location.href, anchor.href);
        if (!showForHashAnchor && isAnchor) return;
        if (
          newUrl === currentUrl ||
          opensElsewhere ||
          isSpecialScheme ||
          isAnchor ||
          event.ctrlKey ||
          event.metaKey ||
          event.shiftKey ||
          event.altKey ||
          !toAbsoluteURL(anchor.href).startsWith("http")
        ) {
          NProgress.start();
          NProgress.done();
          removeBusyClass();
        } else {
          NProgress.start();
        }
      } catch {
        NProgress.start();
        NProgress.done();
      }
    }

    const handlePageHide = () => {
      NProgress.done();
      removeBusyClass();
    };
    const handleBackAndForth = () => {
      NProgress.done();
    };

    const history = window.history;
    const pushState = history.pushState;
    history.pushState = (...args: Parameters<History["pushState"]>) => {
      NProgress.done();
      removeBusyClass();
      return pushState.apply(history, args);
    };
    const replaceState = history.replaceState;
    history.replaceState = (...args: Parameters<History["replaceState"]>) => {
      NProgress.done();
      removeBusyClass();
      return replaceState.apply(history, args);
    };

    window.addEventListener("popstate", handleBackAndForth);
    document.addEventListener("click", handleClick);
    window.addEventListener("pagehide", handlePageHide);
    return () => {
      document.removeEventListener("click", handleClick);
      window.removeEventListener("pagehide", handlePageHide);
      window.removeEventListener("popstate", handleBackAndForth);
    };
  }, []);

  return (
    <style nonce={nonce}>
      {`#nprogress{pointer-events:none}#nprogress .bar{background:${barColor};position:fixed;z-index:${zIndex};${showAtBottom ? "bottom: 0;" : "top: 0;"}left:0;width:100%;height:${height ?? 3}px}#nprogress .peg{display:block;position:absolute;right:0;width:100px;height:100%;${boxShadow};opacity:1;-webkit-transform:rotate(3deg) translate(0px,-4px);-ms-transform:rotate(3deg) translate(0px,-4px);transform:rotate(3deg) translate(0px,-4px)}#nprogress .spinner{display:block;position:fixed;z-index:${zIndex};${showAtBottom ? "bottom: 15px;" : "top: 15px;"}right:15px}#nprogress .spinner-icon{width:18px;height:18px;box-sizing:border-box;border:2px solid transparent;border-top-color:${barColor};border-left-color:${barColor};border-radius:50%;-webkit-animation:nprogress-spinner 400ms linear infinite;animation:nprogress-spinner 400ms linear infinite}.nprogress-custom-parent{overflow:hidden;position:relative}.nprogress-custom-parent #nprogress .bar,.nprogress-custom-parent #nprogress .spinner{position:absolute}@-webkit-keyframes nprogress-spinner{0%{-webkit-transform:rotate(0deg)}100%{-webkit-transform:rotate(360deg)}}@keyframes nprogress-spinner{0%{transform:rotate(0deg)}100%{transform:rotate(360deg)}}`}
    </style>
  );
}
