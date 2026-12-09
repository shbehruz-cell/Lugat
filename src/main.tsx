import {StrictMode} from "react"
import {createRoot} from "react-dom/client"
import {createBrowserRouter,RouterProvider} from "react-router"
import "./index.css"
import {requireAuth} from "./common/request.ts"
import Login from "./pages/Login.tsx"
import Layout,{layoutLoader} from "./pages/Layout.tsx"
import WordsList,{wordsLoader} from "./pages/WordsList.tsx"
import WordPage,{wordLoader} from "./pages/WordPage.tsx"
import WordLists,{wordListsLoader} from "./pages/WordLists.tsx"
import ListPage,{listLoader} from "./pages/ListPage.tsx"
import ErrorPage from "./pages/ErrorPage.tsx"

const router = createBrowserRouter([
  {path: "/login", element: <Login />},
  {
    path: "/",
    element: <Layout />,
    loader: () => requireAuth() || layoutLoader(),
    errorElement: <ErrorPage />,
    children: [
      {index: true, element: <WordsList />, loader: wordsLoader},
      {path: "words/:id", element: <WordPage />, loader: wordLoader},
      {path: "lists", element: <WordLists />, loader: wordListsLoader},
      {path: "lists/:id", element: <ListPage />, loader: listLoader},
    ],
  },
])

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>
)
