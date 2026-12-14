import { createBrowserRouter, RouterProvider } from "react-router-dom";
import { MainLayout } from "./components/layout/MainLayout";
import StatePage from "./pages/StatePage";
import ComparePage from "./pages/ComparePage";
import MethodologyPage from "./pages/MethodologyPage";

export const routes = [
  {
    path: "/",
    element: <MainLayout />,
    children: [
      { index: true, element: <StatePage /> },
      { path: "compare", element: <ComparePage /> },
      { path: "methodology", element: <MethodologyPage /> },
    ],
  },
];

const router = createBrowserRouter(routes);

function App() {
  return <RouterProvider router={router} />;
}

export default App;
