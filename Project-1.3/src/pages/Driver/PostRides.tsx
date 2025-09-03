import React, { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import {
  FileText,
  Route,
  DollarSign,
  RotateCcw,
  CheckCircle,
  ArrowLeft,
} from "lucide-react";

// Import your actual tab components
import RideDetails, {
  type RideDetailsFormData,
} from "@/components/Ride Posting/RideDetails";
import { RouteVisualization } from "@/components/Ride Posting/RouteVisualization";
import SeatPricing from "@/components/Ride Posting/seatPricing";
import { ReturnRideForm } from "@/components/Ride Posting/ReturnRideForm";
import Review from "@/components/Ride Posting/Review";

// Define types
type SeatPricingData = { [seatId: string]: number };

// Tab configuration
const TABS = [
  {
    id: "rideDetails",
    label: "Ride Details",
    shortLabel: "Details",
    icon: FileText,
    description: "Enter basic ride information",
  },
  {
    id: "routeVisualization",
    label: "Route Preview",
    shortLabel: "Route",
    icon: Route,
    description: "Visualize your journey",
  },
  {
    id: "seatPricing",
    label: "Seat Pricing",
    shortLabel: "Pricing",
    icon: DollarSign,
    description: "Set individual seat prices",
  },
  {
    id: "returnRideForm",
    label: "Return Journey",
    shortLabel: "Return",
    icon: RotateCcw,
    description: "Optional return trip",
  },
  {
    id: "review",
    label: "Review & Post",
    shortLabel: "Review",
    icon: CheckCircle,
    description: "Final confirmation",
  },
] as const;

type TabId = (typeof TABS)[number]["id"];

interface PostRidesState {
  rideDetails: RideDetailsFormData | null;
  seatPricing: SeatPricingData | null;
  returnRide: any | null;
  vehicleTypeId: string | null;
  seatLayout: any | null;
}

export const PostRides: React.FC = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  // Get edit data from router state
  const editData = location.state?.editData;
  const mode = location.state?.mode;
  const isEditMode = mode === "edit" && editData;

  // State management
  const [currentTab, setCurrentTab] = useState<TabId>("rideDetails");
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState<PostRidesState>({
    rideDetails: null,
    seatPricing: null,
    returnRide: null,
    vehicleTypeId: null,
    seatLayout: null,
  });

  // Tab completion tracking
  const [completedTabs, setCompletedTabs] = useState<Set<TabId>>(new Set());

  // Initialize form data with edit data if available
  useEffect(() => {
    if (isEditMode && editData) {
      const initialRideDetails: RideDetailsFormData = {
        fromCity: editData.from_city || "",
        toCity: editData.to_city || "",
        departureDate: editData.departure_date
          ? new Date(editData.departure_date)
          : new Date(),
        departureTime: editData.departure_time || "",
        pickupPoint: editData.pickup_point || "",
        availableSeats: editData.available_seats || 1,
        pricePerSeat: editData.price_per_seat || 0,
        vehicleId: editData.vehicle_id || "",
        notes: editData.notes || "",
      };

      setFormData((prev) => ({
        ...prev,
        rideDetails: initialRideDetails,
        vehicleTypeId: editData.vehicle_type_id || null,
        seatLayout: editData.seat_layout || null,
        seatPricing: editData.seat_pricing || null,
      }));

      // Mark tabs as completed if we have data
      const completed = new Set<TabId>(["rideDetails"]);
      if (editData.from_city && editData.to_city) {
        completed.add("routeVisualization");
      }
      if (editData.seat_pricing) {
        completed.add("seatPricing");
      }
      setCompletedTabs(completed);
    }
  }, [isEditMode, editData]);

  // Calculate progress
  const calculateProgress = () => {
    const currentIndex = TABS.findIndex((tab) => tab.id === currentTab);
    return ((currentIndex + 1) / TABS.length) * 100;
  };

  // Get tab accessibility
  const getTabAccessibility = (tabId: TabId): boolean => {
    switch (tabId) {
      case "rideDetails":
        return true;
      case "routeVisualization":
        return (
          !!(formData.rideDetails?.fromCity && formData.rideDetails?.toCity) ||
          !!(isEditMode && editData?.from_city && editData?.to_city)
        );
      case "seatPricing":
        return (
          !!formData.rideDetails?.vehicleId ||
          !!(isEditMode && editData?.vehicle_id)
        );
      case "returnRideForm":
        return !!formData.seatPricing || !!(isEditMode && editData);
      case "review":
        return (
          !!(formData.rideDetails && formData.seatPricing) ||
          !!(isEditMode && editData)
        );
      default:
        return false;
    }
  };

  // Fetch vehicle type information when ride details change
  useEffect(() => {
    const fetchVehicleType = async () => {
      if (!formData.rideDetails?.vehicleId) return;

      try {
        const { data: vehicle, error: vehicleError } = await supabase
          .from("vehicles")
          .select("vehicle_type_id, seat_capacity")
          .eq("id", formData.rideDetails.vehicleId)
          .single();

        if (vehicleError) {
          console.error("Vehicle fetch error:", vehicleError);
          return;
        }

        if (vehicle?.vehicle_type_id) {
          const { data: vehicleType, error: typeError } = await supabase
            .from("vehicle_types")
            .select("*")
            .eq("id", vehicle.vehicle_type_id)
            .single();

          if (typeError) {
            console.error("Vehicle type fetch error:", typeError);
            return;
          }

          if (vehicleType) {
            setFormData((prev) => ({
              ...prev,
              vehicleTypeId: vehicle.vehicle_type_id,
              seatLayout: vehicleType.layout_config,
            }));
          }
        }
      } catch (error) {
        console.error("Error in fetchVehicleType:", error);
      }
    };

    fetchVehicleType();
  }, [formData.rideDetails?.vehicleId]);

  // Handle tab navigation
  const handleTabChange = (tabId: TabId) => {
    if (getTabAccessibility(tabId)) {
      setCurrentTab(tabId);
    }
  };

  // Handle next tab navigation
  const handleNext = (tabId: TabId, data?: any) => {
    // Mark current tab as completed
    setCompletedTabs((prev) => new Set([...prev, currentTab]));

    // Update form data if provided
    if (data) {
      setFormData((prev) => ({
        ...prev,
        [tabId === "rideDetails"
          ? "rideDetails"
          : tabId === "seatPricing"
          ? "seatPricing"
          : tabId === "returnRideForm"
          ? "returnRide"
          : tabId]: data,
      }));
    }

    // Navigate to next tab
    const currentIndex = TABS.findIndex((tab) => tab.id === currentTab);
    if (currentIndex < TABS.length - 1) {
      const nextTab = TABS[currentIndex + 1].id;
      setCurrentTab(nextTab);
    }
  };

  // Handle back navigation
  const handleBack = () => {
    const currentIndex = TABS.findIndex((tab) => tab.id === currentTab);
    if (currentIndex > 0) {
      const prevTab = TABS[currentIndex - 1].id;
      setCurrentTab(prevTab);
    }
  };

  // Handle form submission
  const handleSubmit = async () => {
    if (!user || !formData.rideDetails) {
      toast({
        title: "Error",
        description: "Missing required data. Please complete all steps.",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);

    try {
      // Prepare main ride data
      const mainRideData = {
        driver_id: user.id,
        vehicle_id: formData.rideDetails.vehicleId,
        vehicle_type_id: formData.vehicleTypeId,
        from_city: formData.rideDetails.fromCity,
        to_city: formData.rideDetails.toCity,
        departure_date: formData.rideDetails.departureDate
          .toISOString()
          .split("T")[0],
        departure_time: formData.rideDetails.departureTime,
        pickup_point: formData.rideDetails.pickupPoint,
        available_seats: formData.rideDetails.availableSeats,
        price_per_seat: formData.rideDetails.pricePerSeat,
        seat_layout: formData.seatLayout,
        seat_pricing: formData.seatPricing,
        notes: formData.rideDetails.notes || null,
        is_active: true,
      };

      let result;
      if (isEditMode && editData) {
        // Update existing ride
        const { data: updatedRide, error: updateError } = await supabase
          .from("rides")
          .update(mainRideData)
          .eq("id", editData.id)
          .select()
          .single();

        if (updateError) throw updateError;
        result = updatedRide;
      } else {
        // Insert new ride
        const { data: newRide, error: insertError } = await supabase
          .from("rides")
          .insert(mainRideData)
          .select()
          .single();

        if (insertError) throw insertError;
        result = newRide;
      }

      // Insert return ride if enabled (only for new rides)
      if (!isEditMode && formData.returnRide?.enableReturnRide) {
        const returnRideData = {
          driver_id: user.id,
          vehicle_id: formData.rideDetails.vehicleId,
          vehicle_type_id: formData.vehicleTypeId,
          from_city: formData.rideDetails.toCity,
          to_city: formData.rideDetails.fromCity,
          departure_date: formData.returnRide.returnDate
            .toISOString()
            .split("T")[0],
          departure_time: formData.returnRide.returnTime,
          pickup_point: formData.returnRide.returnPickupPoint,
          available_seats: formData.returnRide.returnAvailableSeats,
          price_per_seat: formData.returnRide.returnPricePerSeat,
          seat_layout: formData.seatLayout,
          seat_pricing: formData.seatPricing,
          notes: formData.returnRide.returnNotes || null,
          is_active: true,
        };

        const { error: returnRideError } = await supabase
          .from("rides")
          .insert(returnRideData);

        if (returnRideError) throw returnRideError;
      }

      toast({
        title: "Success!",
        description: isEditMode
          ? "Ride updated successfully!"
          : formData.returnRide?.enableReturnRide
          ? "Both rides posted successfully!"
          : "Ride posted successfully!",
      });

      // Navigate back to dashboard
      navigate("/driver/dashboard");
    } catch (error) {
      console.error("Error posting rides:", error);
      toast({
        title: "Error",
        description: isEditMode
          ? "Failed to update ride. Please try again."
          : "Failed to post ride(s). Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-6 max-w-6xl">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">
                {isEditMode ? "Edit Ride" : "Post New Ride"}
              </h1>
              <p className="text-gray-600 mt-1">
                {isEditMode
                  ? "Update your ride details"
                  : "Create a new ride posting for passengers"}
              </p>
            </div>
            <Button
              variant="outline"
              onClick={() => navigate("/driver/dashboard")}
              className="flex items-center gap-2"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Dashboard
            </Button>
          </div>

          {/* Progress Bar */}
          <div className="space-y-2">
            <div className="flex justify-between text-sm text-gray-600">
              <span>Progress</span>
              <span>{Math.round(calculateProgress())}% Complete</span>
            </div>
            <Progress value={calculateProgress()} className="h-2" />
          </div>
        </div>

        {/* Main Content */}
        <Tabs
          value={currentTab}
          onValueChange={handleTabChange}
          className="w-full"
        >
          {/* Tab Navigation */}
          <TabsList className="grid w-full grid-cols-5 mb-8 h-auto p-1">
            {TABS.map((tab, index) => {
              const Icon = tab.icon;
              const isAccessible = getTabAccessibility(tab.id);
              const isCompleted = completedTabs.has(tab.id);
              const isCurrent = currentTab === tab.id;

              return (
                <TabsTrigger
                  key={tab.id}
                  value={tab.id}
                  disabled={!isAccessible}
                  className={`
                    flex flex-col items-center space-y-2 p-4 h-auto relative
                    ${
                      !isAccessible
                        ? "opacity-50 cursor-not-allowed"
                        : "cursor-pointer hover:bg-accent"
                    }
                    ${
                      isCurrent
                        ? "data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
                        : ""
                    }
                  `}
                >
                  <div className="relative">
                    <Icon className="h-5 w-5" />
                    {isCompleted && !isCurrent && (
                      <div className="absolute -top-1 -right-1 w-3 h-3 bg-green-500 rounded-full flex items-center justify-center">
                        <CheckCircle className="h-2 w-2 text-white" />
                      </div>
                    )}
                  </div>
                  <div className="text-center">
                    <div className="text-xs font-medium hidden sm:block">
                      {tab.label}
                    </div>
                    <div className="text-xs font-medium sm:hidden">
                      {tab.shortLabel}
                    </div>
                  </div>
                  <div className="text-[10px] text-muted-foreground hidden md:block text-center">
                    {tab.description}
                    {!isAccessible && (
                      <span className="block text-red-500">
                        Complete previous steps
                      </span>
                    )}
                  </div>
                </TabsTrigger>
              );
            })}
          </TabsList>

          {/* Tab Content */}
          <div className="mt-8">
            <TabsContent value="rideDetails" className="space-y-0">
              <RideDetails
                onNext={(data) => handleNext("rideDetails", data)}
                onDataChange={(data) =>
                  setFormData((prev) => ({ ...prev, rideDetails: data }))
                }
                initialData={formData.rideDetails || undefined}
                editData={editData}
              />
            </TabsContent>

            <TabsContent value="routeVisualization" className="space-y-0">
              <RouteVisualization
                fromCity={
                  formData.rideDetails?.fromCity || editData?.from_city || ""
                }
                toCity={formData.rideDetails?.toCity || editData?.to_city || ""}
                onNext={() => handleNext("routeVisualization")}
                onBack={handleBack}
              />
            </TabsContent>

            <TabsContent value="seatPricing" className="space-y-0">
              <SeatPricing
                vehicleLayout={formData.seatLayout || editData?.seat_layout}
                vehicleId={
                  formData.rideDetails?.vehicleId || editData?.vehicle_id
                }
                initialPricing={formData.seatPricing || editData?.seat_pricing}
                basePrice={
                  formData.rideDetails?.pricePerSeat ||
                  editData?.price_per_seat ||
                  500
                }
                onNext={(data) => handleNext("seatPricing", data)}
                onBack={handleBack}
                onDataChange={(data) =>
                  setFormData((prev) => ({ ...prev, seatPricing: data }))
                }
              />
            </TabsContent>

            <TabsContent value="returnRideForm" className="space-y-0">
              <ReturnRideForm
                outboundRide={formData.rideDetails || editData}
                onNext={(data) => handleNext("returnRideForm", data)}
                onBack={handleBack}
                initialData={formData.returnRide}
              />
            </TabsContent>

            <TabsContent value="review" className="space-y-0">
              <Review
                rideDetails={formData.rideDetails}
                seatPricing={formData.seatPricing}
                returnRide={formData.returnRide}
                onSubmit={handleSubmit}
                onBack={handleBack}
                onEdit={(tabId) => setCurrentTab(tabId as TabId)}
                loading={loading}
                editData={editData}
                isEditMode={isEditMode}
              />
            </TabsContent>
          </div>
        </Tabs>
      </div>
    </div>
  );
};

export default PostRides;
