import {StrictMode} from "react"
import {createRoot} from "react-dom/client"
import {createBrowserRouter,redirect,RouterProvider} from "react-router"
import "./index.css"
import {requireAuth} from "./common/request.ts"
import Login from "./pages/Login.tsx"
import Layout,{layoutLoader} from "./pages/Layout.tsx"
import WordsList,{wordsLoader} from "./pages/WordsList.tsx"
import WordPage,{wordLoader} from "./pages/WordPage.tsx"
import WordLists,{wordListsLoader} from "./pages/WordLists.tsx"
import ListPage,{listLoader} from "./pages/ListPage.tsx"
import Thesaurus,{thesaurusLoader} from "./pages/Thesaurus.tsx"
import Search,{searchLoader} from "./pages/Search.tsx"
import Profile,{profileLoader} from "./pages/Profile.tsx"
import Games,{gamesLoader} from "./pages/Games.tsx"
import GamePlay,{gameLoader} from "./pages/games/GamePlay.tsx"
import Rooms,{roomsLoader} from "./pages/games/Rooms.tsx"
import Room,{roomLoader} from "./pages/games/Room.tsx"
import Friends,{friendsLoader} from "./pages/Friends.tsx"
import UserProfile,{userProfileLoader} from "./pages/UserProfile.tsx"
import ErrorPage from "./pages/ErrorPage.tsx"
import AdminLayout,{adminLoader} from "./pages/admin/AdminLayout.tsx"
import Dictionaries from "./pages/admin/Dictionaries.tsx"
import Words,{adminWordsLoader} from "./pages/admin/Words.tsx"
import WordEditor,{adminWordLoader} from "./pages/admin/WordEditor.tsx"
import Meanings,{dictionaryWordsLoader} from "./pages/admin/Meanings.tsx"
import Examples from "./pages/admin/Examples.tsx"
import Pronunciations,{adminPronunciationsLoader} from "./pages/admin/Pronunciations.tsx"
import PronunciationCategories,{pronunciationCategoriesLoader} from "./pages/admin/PronunciationCategories.tsx"
import PartsOfSpeech,{partsOfSpeechLoader} from "./pages/admin/PartsOfSpeech.tsx"
import Properties,{propertiesLoader} from "./pages/admin/Properties.tsx"
import Languages from "./pages/admin/Languages.tsx"
import Access,{accessLoader} from "./pages/admin/Access.tsx"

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
      {path: "profile", element: <Profile />, loader: profileLoader},
      {path: "search", element: <Search />, loader: searchLoader},
      {path: "thesaurus", element: <Thesaurus />, loader: thesaurusLoader},
      {path: "thesaurus/:id", element: <Thesaurus />, loader: thesaurusLoader},
      {path: "games", element: <Games />, loader: gamesLoader},
      {path: "games/rooms", element: <Rooms />, loader: roomsLoader},
      {path: "games/rooms/:code", element: <Room />, loader: roomLoader},
      {path: "games/:game", element: <GamePlay />, loader: gameLoader},
      {path: "friends", element: <Friends />, loader: friendsLoader},
      {path: "users/:username", element: <UserProfile />, loader: userProfileLoader},
    ],
  },
  {
    path: "/admin",
    element: <AdminLayout />,
    loader: () => requireAuth() || adminLoader(),
    errorElement: <ErrorPage />,
    children: [
      {index: true, loader: () => redirect("/admin/dictionaries")},
      {path: "dictionaries", element: <Dictionaries />},
      {path: "words", element: <Words />, loader: adminWordsLoader},
      {path: "words/:id", element: <WordEditor />, loader: adminWordLoader},
      {path: "meanings", element: <Meanings />, loader: dictionaryWordsLoader},
      {path: "examples", element: <Examples />, loader: dictionaryWordsLoader},
      {path: "pronunciations", element: <Pronunciations />, loader: adminPronunciationsLoader},
      {path: "pronunciation-categories", element: <PronunciationCategories />, loader: pronunciationCategoriesLoader},
      {path: "parts-of-speech", element: <PartsOfSpeech />, loader: partsOfSpeechLoader},
      {path: "properties", element: <Properties />, loader: propertiesLoader},
      {path: "languages", element: <Languages />},
      {path: "access", element: <Access />, loader: accessLoader},
    ],
  },
])

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>
)
