import "./style.css";
export const metadata = { title: "PartyUp • Squad finder" };
export default function Layout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
