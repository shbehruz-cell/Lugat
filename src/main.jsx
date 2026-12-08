import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router";
import "./index.css";
import { requireAuth } from "./api.js";
import Login from "./pages/Login.jsx";
import Layout, { layoutLoader } from "./pages/Layout.jsx";
import WordsList, { wordsLoader } from "./pages/WordsList.jsx";
import WordPage, { wordLoader } from "./pages/WordPage.jsx";
import ErrorPage from "./pages/ErrorPage.jsx";

const router = createBrowserRouter([
  { path: "/login", element: <Login /> },
  {
    path: "/",
    element: <Layout />,
    loader: () => requireAuth() || layoutLoader(),
    errorElement: <ErrorPage />,
    children: [
      { index: true, element: <WordsList />, loader: wordsLoader },
      { path: "words/:id", element: <WordPage />, loader: wordLoader },
    ],
  },
]);

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>
);
