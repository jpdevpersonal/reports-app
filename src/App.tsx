import { Route, Routes } from "react-router-dom";
import RootLayout from "./layouts/RootLayout";
import ReportsListPage from "./pages/ReportsListPage";
import ExecutionResultsPage from "./pages/ExecutionResultsPage";
import NotFoundPage from "./pages/NotFoundPage";
import InputPage from "./pages/InputPage";

export default function App() {
  return (
    <Routes>
      <Route element={<RootLayout />}>
        <Route path="/" element={<ReportsListPage />} />
        <Route path="/reports/:id/input" element={<InputPage />} />
        <Route path="/reports/:id" element={<ExecutionResultsPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
