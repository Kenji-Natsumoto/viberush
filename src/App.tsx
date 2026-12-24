import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { ScrollToTop } from "@/components/ScrollToTop";
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import ProductDetail from "./pages/ProductDetail";
import About from "./pages/About";
import Terms from "./pages/Terms";
import Privacy from "./pages/Privacy";
import Brand from "./pages/Brand";
import NotFound from "./pages/NotFound";
import ShortUrlRedirect from "./pages/ShortUrlRedirect";
import ShareRedirect from "./pages/ShareRedirect";
import Images from "./pages/Images";
import AdminClaims from "./pages/AdminClaims";
import AdminAnalytics from "./pages/AdminAnalytics";
import AdminRevise from "./pages/AdminRevise";
import AdminCurations from "./pages/AdminCurations";
import Dashboard from "./pages/Dashboard";
import Explore from "./pages/Explore";
import Chronicles from "./pages/Chronicles";
import ChroniclesAdmin from "./pages/ChroniclesAdmin";
import ShipGuide from "./pages/ShipGuide";
import Ship from "./pages/Ship";
import MakerProfile from "./pages/MakerProfile";
import MoreDetail from "./pages/MoreDetail";
import Question from "./pages/Question";
import { FloatingShipButton } from "@/components/FloatingShipButton";
import { UTMCapture } from "@/components/UTMCapture";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 3,
      retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 5000),
      staleTime: 1000 * 60 * 2,
      gcTime: 1000 * 60 * 10,
      refetchOnWindowFocus: true,
      networkMode: 'always' as const,
    },
  },
});

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <ScrollToTop />
        <UTMCapture />
        <AuthProvider>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/product/:id" element={<ProductDetail />} />
            <Route path="/s/:code" element={<ShortUrlRedirect />} />
            <Route path="/share/:id" element={<ShareRedirect />} />
            <Route path="/auth" element={<Auth />} />
            <Route path="/about" element={<About />} />
            <Route path="/terms" element={<Terms />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/brand" element={<Brand />} />
            <Route path="/images" element={<Images />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/explore" element={<Explore />} />
            <Route path="/chronicles" element={<Chronicles />} />
            <Route path="/dashboard/chronicles" element={<ChroniclesAdmin />} />
            <Route path="/admin/claims" element={<AdminClaims />} />
            <Route path="/admin/analytics" element={<AdminAnalytics />} />
            <Route path="/admin/revise" element={<AdminRevise />} />
            <Route path="/admin/curations" element={<AdminCurations />} />
            <Route path="/ship" element={<Ship />} />
            <Route path="/ship-guide" element={<ShipGuide />} />
            <Route path="/maker/:username" element={<MakerProfile />} />
            <Route path="/more-detail" element={<MoreDetail />} />
            <Route path="/question" element={<Question />} />
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
          <FloatingShipButton />
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
