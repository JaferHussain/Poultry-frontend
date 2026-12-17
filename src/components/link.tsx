import { forwardRef, type AnchorHTMLAttributes } from "react";
import { routerStore } from "@/lib/navigation";

type LinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & {
  href: string;
  replace?: boolean;
  scroll?: boolean;
  prefetch?: boolean | null;
};

/** An anchor that navigates on the client for ordinary left clicks (like next/link). */
const Link = forwardRef<HTMLAnchorElement, LinkProps>(function Link(
  { href, replace = false, scroll, prefetch: _prefetch, onClick, children, ...props },
  ref
) {
  return (
    <a
      {...props}
      ref={ref}
      href={href}
      onClick={event => {
        onClick?.(event);
        if (event.defaultPrevented || event.button !== 0) return;
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        if ((props.target && props.target !== "_self") || props.download !== undefined) return;
        event.preventDefault();
        routerStore.navigate(href, replace, { scroll });
      }}
    >
      {children}
    </a>
  );
});

export default Link;
