import { useRouter } from "next/router";
import NextLink from "next/link";
import type React from "react";

type ActiveLinkProps = {
  children: React.ReactNode;
  activeClassName?: string;
  target?: string;
  href: string;
  onClick?: React.MouseEventHandler<HTMLAnchorElement>;
  /** The path a dynamic route is shown under; the link is active there too. */
  as?: string;
  style?: React.CSSProperties;
  ref?: React.Ref<HTMLAnchorElement>;
};

// A link that is given the class `active` on its own page. It takes a ref, because a library component that renders it
// as its child (`asChild`) hands it one.
export function ActiveLink({
  children,
  activeClassName = "active",
  href,
  target,
  style = {
    textDecoration: "none",
  },
  ref,
  as: asPathOfRoute,
  onClick,
}: ActiveLinkProps) {
  const { asPath } = useRouter();

  // pages/index.js will be matched via props.href
  // pages/about.js will be matched via props.href
  // pages/[slug].js will be matched via props.as

  const className =
    asPath === href || asPath === asPathOfRoute
      ? `${activeClassName}`.trim()
      : undefined;

  return (
    <NextLink
      ref={ref}
      href={href}
      {...{ className, target }}
      onClick={onClick}
      style={style}
    >
      {children}
    </NextLink>
  );
}
