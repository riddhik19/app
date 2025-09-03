import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import {
  ArrowLeft,
  CheckCircle,
  FileText,
  Route,
  DollarSign,
  RotateCcw,
  MapPin,
  Clock,
  Users,
  Car,
  AlertTriangle,
  TrendingUp,
  Eye,
  Edit3,
} from "lucide-react";
import { format } from "date-fns";
import { type RideDetailsFormData } from "./RideDetails";
import {
  type SeatPricing,
  calculateTotalRevenue,
  getPricingStats,
} from "@/utils/seatLayoutUtils";

interface ReviewProps {
  rideDetails: RideDetailsFormData | null;
  seatPricing: SeatPricing | null;
  returnRide: any | null;
  onSubmit: () => void;
  onBack: () => void;
  onEdit?: (tabId: string) => void;
  loading: boolean;
  editData?: any;       
  isEditMode?: boolean;  
  vehicleInfo?: {
    car_model: string;
    license_plate: string;
    vehicle_type: string;
  };
}

export const Review: React.FC<ReviewProps> = ({
  rideDetails,
  seatPricing,
  returnRide,
  onSubmit,
  onBack,
  onEdit,
  loading,
  vehicleInfo,
}) => {
  const { toast } = useToast();
  const [vehicleData, setVehicleData] = useState(vehicleInfo);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);

  // Fetch vehicle details if not provided
  useEffect(() => {
    const fetchVehicleData = async () => {
      if (!rideDetails?.vehicleId || vehicleData) return;

      try {
        const { data, error } = await supabase
          .from("vehicles")
          .select("car_model, license_plate, vehicle_types(name)")
          .eq("id", rideDetails.vehicleId)
          .single();

        if (error) throw error;

        setVehicleData({
          car_model: data.car_model,
          license_plate: data.license_plate,
          vehicle_type: data.vehicle_types?.name || "Unknown",
        });
      } catch (error) {
        console.error("Error fetching vehicle data:", error);
      }
    };

    fetchVehicleData();
  }, [rideDetails?.vehicleId, vehicleData]);

  // Validate all data before submission
  useEffect(() => {
    const errors: string[] = [];

    if (!rideDetails) {
      errors.push("Ride details are missing");
    } else {
      if (!rideDetails.fromCity || !rideDetails.toCity) {
        errors.push("Route information is incomplete");
      }
      if (!rideDetails.departureDate || !rideDetails.departureTime) {
        errors.push("Schedule information is missing");
      }
      if (!rideDetails.vehicleId) {
        errors.push("Vehicle selection is required");
      }
    }

    if (!seatPricing || Object.keys(seatPricing).length === 0) {
      errors.push("Seat pricing is not configured");
    }

    if (returnRide?.enableReturnRide) {
      if (
        !returnRide.returnDate ||
        !returnRide.returnTime ||
        !returnRide.returnPickupPoint
      ) {
        errors.push("Return ride details are incomplete");
      }
    }

    setValidationErrors(errors);
  }, [rideDetails, seatPricing, returnRide]);

  // Calculate pricing statistics
  const pricingStats = seatPricing ? getPricingStats(seatPricing) : null;
  const totalRevenue = seatPricing ? calculateTotalRevenue(seatPricing) : 0;
  const uniformRevenue = rideDetails
    ? rideDetails.pricePerSeat * Object.keys(seatPricing || {}).length
    : 0;
  const extraRevenue = totalRevenue - uniformRevenue;
  const revenueIncrease =
    uniformRevenue > 0 ? (extraRevenue / uniformRevenue) * 100 : 0;

  const handleSubmit = () => {
    if (validationErrors.length > 0) {
      toast({
        title: "Validation Failed",
        description: "Please fix all errors before submitting",
        variant: "destructive",
      });
      return;
    }

    onSubmit();
  };

  if (!rideDetails) {
    return (
      <div className="text-center py-12">
        <AlertTriangle className="h-12 w-12 text-yellow-500 mx-auto mb-4" />
        <h3 className="text-lg font-semibold text-gray-900 mb-2">
          No Data to Review
        </h3>
        <p className="text-gray-600 mb-4">
          Please complete the previous steps first.
        </p>
        <Button variant="outline" onClick={onBack}>
          Go Back
        </Button>
      </div>
    );
  }

  return (
    <div className="w-full space-y-6">
      {/* Header */}
      <div className="mb-8">
        <h2 className="text-2xl font-bold text-gray-900 mb-2">
          Review & Confirm
        </h2>
        <p className="text-gray-600">
          Please review all details before posting your ride
        </p>
      </div>

      {/* Validation Errors */}
      {validationErrors.length > 0 && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>
            <div className="space-y-1">
              <div className="font-semibold">
                Please fix the following issues:
              </div>
              <ul className="list-disc list-inside space-y-1">
                {validationErrors.map((error, index) => (
                  <li key={index} className="text-sm">
                    {error}
                  </li>
                ))}
              </ul>
            </div>
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-6">
        {/* Main Ride Details */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-blue-600" />
                Main Ride Details
              </div>
              {onEdit && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onEdit("rideDetails")}
                  className="flex items-center gap-1"
                >
                  <Edit3 className="h-3 w-3" />
                  Edit
                </Button>
              )}
            </CardTitle>
            <CardDescription>Your primary ride information</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Route Information */}
            <div className="space-y-3">
              <h4 className="font-semibold text-gray-800 flex items-center gap-2">
                <Route className="h-4 w-4" />
                Route
              </h4>
              <div className="flex items-center justify-center p-4 bg-blue-50 rounded-lg">
                <div className="flex items-center space-x-4">
                  <div className="text-center">
                    <div className="font-semibold text-blue-900">
                      {rideDetails.fromCity}
                    </div>
                    <div className="text-xs text-blue-600">From</div>
                  </div>
                  <Route className="h-5 w-5 text-blue-600" />
                  <div className="text-center">
                    <div className="font-semibold text-blue-900">
                      {rideDetails.toCity}
                    </div>
                    <div className="text-xs text-blue-600">To</div>
                  </div>
                </div>
              </div>
            </div>

            <Separator />

            {/* Schedule & Pickup */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-3">
                <h4 className="font-semibold text-gray-800 flex items-center gap-2">
                  <Clock className="h-4 w-4" />
                  Schedule
                </h4>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Date:</span>
                    <span className="font-medium">
                      {format(rideDetails.departureDate, "PPP")}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Time:</span>
                    <span className="font-medium">
                      {rideDetails.departureTime}
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <h4 className="font-semibold text-gray-800 flex items-center gap-2">
                  <MapPin className="h-4 w-4" />
                  Pickup
                </h4>
                <div className="text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Location:</span>
                    <span className="font-medium">
                      {rideDetails.pickupPoint}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <Separator />

            {/* Vehicle & Capacity */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-3">
                <h4 className="font-semibold text-gray-800 flex items-center gap-2">
                  <Car className="h-4 w-4" />
                  Vehicle
                </h4>
                {vehicleData ? (
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Model:</span>
                      <span className="font-medium">
                        {vehicleData.car_model}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Plate:</span>
                      <span className="font-medium">
                        {vehicleData.license_plate}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Type:</span>
                      <Badge variant="outline">
                        {vehicleData.vehicle_type}
                      </Badge>
                    </div>
                  </div>
                ) : (
                  <div className="text-sm text-gray-500">
                    Loading vehicle details...
                  </div>
                )}
              </div>

              <div className="space-y-3">
                <h4 className="font-semibold text-gray-800 flex items-center gap-2">
                  <Users className="h-4 w-4" />
                  Capacity
                </h4>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Available Seats:</span>
                    <Badge variant="default">
                      {rideDetails.availableSeats}
                    </Badge>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Base Price:</span>
                    <span className="font-medium">
                      ₹{rideDetails.pricePerSeat}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Notes */}
            {rideDetails.notes && (
              <>
                <Separator />
                <div className="space-y-2">
                  <h4 className="font-semibold text-gray-800">
                    Additional Notes
                  </h4>
                  <div className="text-sm text-gray-600 bg-gray-50 p-3 rounded-lg">
                    {rideDetails.notes}
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Seat Pricing Details */}
        {seatPricing && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <DollarSign className="h-5 w-5 text-green-600" />
                  Seat Pricing Strategy
                </div>
                {onEdit && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onEdit("seatPricing")}
                    className="flex items-center gap-1"
                  >
                    <Edit3 className="h-3 w-3" />
                    Edit
                  </Button>
                )}
              </CardTitle>
              <CardDescription>
                Individual seat pricing and revenue optimization
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Revenue Summary */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="text-center p-4 bg-green-50 rounded-lg">
                  <div className="text-2xl font-bold text-green-700">
                    ₹{totalRevenue}
                  </div>
                  <div className="text-sm text-green-600">Total Revenue</div>
                </div>
                <div className="text-center p-4 bg-blue-50 rounded-lg">
                  <div className="text-2xl font-bold text-blue-700">
                    ₹{uniformRevenue}
                  </div>
                  <div className="text-sm text-blue-600">Uniform Pricing</div>
                </div>
                <div className="text-center p-4 bg-purple-50 rounded-lg">
                  <div className="text-2xl font-bold text-purple-700">
                    {revenueIncrease >= 0 ? "+" : ""}₹{extraRevenue.toFixed(0)}
                  </div>
                  <div className="text-sm text-purple-600">
                    Extra Revenue ({revenueIncrease >= 0 ? "+" : ""}
                    {revenueIncrease.toFixed(1)}%)
                  </div>
                </div>
              </div>

              <Separator />

              {/* Seat-wise Pricing */}
              <div className="space-y-3">
                <h4 className="font-semibold text-gray-800">
                  Seat-wise Pricing
                </h4>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {Object.entries(seatPricing).map(([seatId, price]) => (
                    <div
                      key={seatId}
                      className="flex justify-between items-center p-3 bg-gray-50 rounded-lg"
                    >
                      <span className="font-medium text-gray-800">
                        Seat {seatId}
                      </span>
                      <Badge variant="outline" className="ml-2">
                        ₹{price}
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>

              {/* Pricing Statistics */}
              {pricingStats && (
                <>
                  <Separator />
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                    <div className="text-center">
                      <div className="font-semibold text-gray-900">
                        ₹{pricingStats.min}
                      </div>
                      <div className="text-gray-600">Lowest Price</div>
                    </div>
                    <div className="text-center">
                      <div className="font-semibold text-gray-900">
                        ₹{pricingStats.max}
                      </div>
                      <div className="text-gray-600">Highest Price</div>
                    </div>
                    <div className="text-center">
                      <div className="font-semibold text-gray-900">
                        ₹{pricingStats.average.toFixed(0)}
                      </div>
                      <div className="text-gray-600">Average Price</div>
                    </div>
                    <div className="text-center">
                      <div className="font-semibold text-gray-900">
                        {Object.keys(seatPricing).length}
                      </div>
                      <div className="text-gray-600">Total Seats</div>
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        )}

        {/* Return Ride Details */}
        {returnRide?.enableReturnRide && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <RotateCcw className="h-5 w-5 text-orange-600" />
                  Return Journey
                </div>
                {onEdit && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onEdit("returnRideForm")}
                    className="flex items-center gap-1"
                  >
                    <Edit3 className="h-3 w-3" />
                    Edit
                  </Button>
                )}
              </CardTitle>
              <CardDescription>Your return ride details</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Return Route */}
              <div className="flex items-center justify-center p-4 bg-orange-50 rounded-lg">
                <div className="flex items-center space-x-4">
                  <div className="text-center">
                    <div className="font-semibold text-orange-900">
                      {rideDetails.toCity}
                    </div>
                    <div className="text-xs text-orange-600">From</div>
                  </div>
                  <RotateCcw className="h-5 w-5 text-orange-600" />
                  <div className="text-center">
                    <div className="font-semibold text-orange-900">
                      {rideDetails.fromCity}
                    </div>
                    <div className="text-xs text-orange-600">To</div>
                  </div>
                </div>
              </div>

              {/* Return Details */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Date:</span>
                    <span className="font-medium">
                      {returnRide.returnDate?.toLocaleDateString()}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Time:</span>
                    <span className="font-medium">{returnRide.returnTime}</span>
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Pickup Point:</span>
                    <span className="font-medium">
                      {returnRide.returnPickupPoint}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Price per Seat:</span>
                    <span className="font-medium">
                      ₹{returnRide.returnPricePerSeat}
                    </span>
                  </div>
                </div>
              </div>

              {returnRide.returnNotes && (
                <>
                  <Separator />
                  <div className="space-y-2">
                    <h4 className="font-semibold text-gray-800">
                      Return Notes
                    </h4>
                    <div className="text-sm text-gray-600 bg-gray-50 p-3 rounded-lg">
                      {returnRide.returnNotes}
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        )}

        {/* Summary Card */}
        <Card className="border-2 border-dashed border-primary/20 bg-primary/5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-primary" />
              Posting Summary
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-center">
              <div>
                <div className="text-2xl font-bold text-primary">
                  {returnRide?.enableReturnRide ? "2" : "1"}
                </div>
                <div className="text-sm text-gray-600">
                  Ride{returnRide?.enableReturnRide ? "s" : ""} to be posted
                </div>
              </div>
              <div>
                <div className="text-2xl font-bold text-green-600">
                  ₹{totalRevenue}
                </div>
                <div className="text-sm text-gray-600">
                  Potential revenue per ride
                </div>
              </div>
              <div>
                <div className="text-2xl font-bold text-blue-600">
                  {rideDetails.availableSeats}
                </div>
                <div className="text-sm text-gray-600">Seats available</div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Action Buttons */}
      <div className="flex justify-between pt-8 border-t">
        <Button
          variant="outline"
          onClick={onBack}
          className="flex items-center gap-2"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Return Journey
        </Button>

        <Button
          onClick={handleSubmit}
          disabled={loading || validationErrors.length > 0}
          className="flex items-center gap-2"
          size="lg"
        >
          {loading ? (
            <>
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
              Posting...
            </>
          ) : (
            <>
              <CheckCircle className="h-4 w-4" />
              {returnRide?.enableReturnRide ? "Post Both Rides" : "Post Ride"}
            </>
          )}
        </Button>
      </div>
    </div>
  );
};

export default Review;
