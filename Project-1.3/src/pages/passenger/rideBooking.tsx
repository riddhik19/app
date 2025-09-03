import React, { useState, useEffect } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import {
  MapPin,
  Calendar,
  Clock,
  Users,
  Star,
  Phone,
  Shield,
  ArrowLeft,
  Car,
  CheckCircle,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { SeatVisualization } from "@/components/SeatVisualization";
import { RouteVisualization } from "@/components/Ride Posting/RouteVisualization";
import { useNavigate, useParams } from "react-router-dom";
import { fetchRideById, RideWithDetails } from "@/utils/fetchRides";

interface BookingForm {
  seats_booked: number;
  passenger_name: string;
  passenger_phone: string;
  passenger_email: string;
  emergency_contact_name: string;
  emergency_contact_phone: string;
  passenger_notes: string;
  preferred_seat: string;
  gender: string;
  age: string;
}

const RideBooking: React.FC = () => {
  const { rideId } = useParams<{ rideId: string }>();
  const { profile } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [ride, setRide] = useState<RideWithDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [userBookings, setUserBookings] = useState<any[]>([]);
  const [transferRequest, setTransferRequest] = useState<any>(null);
  const [showTransferNotification, setShowTransferNotification] =
    useState(false);

  const [bookingForm, setBookingForm] = useState<BookingForm>({
    seats_booked: 1,
    passenger_name: profile?.full_name || "",
    passenger_phone: profile?.phone || "",
    passenger_email: profile?.email || "",
    emergency_contact_name: "",
    emergency_contact_phone: "",
    passenger_notes: "",
    preferred_seat: "",
    gender: profile?.gender || "",
    age: profile?.age?.toString() || "",
  });

  useEffect(() => {
    if (rideId) {
      fetchRideDetails();
    } else {
      toast({
        title: "Invalid Ride",
        description: "No ride specified. Redirecting to search.",
        variant: "destructive",
      });
      navigate("/passenger/ride-search");
    }
  }, [rideId]);

  useEffect(() => {
    if (profile?.id) {
      fetchUserBookings();
    }
  }, [profile?.id]);

  const fetchRideDetails = async () => {
    if (!rideId) return;

    setLoading(true);
    try {
      const rideData = await fetchRideById(rideId);

      if (!rideData) {
        toast({
          title: "Ride Not Found",
          description: "The requested ride could not be found.",
          variant: "destructive",
        });
        navigate("/passenger/ride-search");
        return;
      }

      setRide(rideData);
    } catch (error) {
      console.error("Error fetching ride details:", error);
      toast({
        title: "Error",
        description: "Failed to load ride details. Please try again.",
        variant: "destructive",
      });
      navigate("/ride-search");
    } finally {
      setLoading(false);
    }
  };

  const fetchUserBookings = async () => {
    if (!profile?.id) return;
    try {
      const { data, error } = await supabase
        .from("bookings")
        .select("ride_id, status")
        .eq("passenger_id", profile.id)
        .in("status", ["pending", "confirmed"]);

      if (error) throw error;
      setUserBookings(data || []);
    } catch (error) {
      console.error("Error fetching bookings:", error);
    }
  };

  const handleBookRide = async () => {
    if (!ride || !profile) {
      toast({
        title: "Authentication Required",
        description: "Please log in to book a ride.",
        variant: "destructive",
      });
      return;
    }

    setBookingLoading(true);
    try {
      // Validate required fields
      if (
        !bookingForm.gender ||
        !bookingForm.age ||
        !bookingForm.passenger_name ||
        !bookingForm.passenger_phone
      ) {
        toast({
          title: "Missing Information",
          description: "Please fill in all required passenger details",
          variant: "destructive",
        });
        setBookingLoading(false);
        return;
      }

      // Check existing bookings
      const existingBooking = userBookings.find(
        (booking) =>
          booking.ride_id === ride.id &&
          ["pending", "confirmed"].includes(booking.status)
      );

      if (existingBooking) {
        toast({
          title: "Already Booked",
          description:
            "You have an active booking for this ride. Cancel it first.",
          variant: "destructive",
        });
        setBookingLoading(false);
        return;
      }

      if (bookingForm.seats_booked > ride.available_seats) {
        toast({
          title: "Not Enough Seats",
          description: `Only ${ride.available_seats} seat(s) available.`,
          variant: "destructive",
        });
        setBookingLoading(false);
        return;
      }

      const totalPrice = bookingForm.seats_booked * ride.price_per_seat;

      // Update profile with gender and age
      await supabase
        .from("profiles")
        .update({
          gender: bookingForm.gender,
          age: parseInt(bookingForm.age),
        })
        .eq("id", profile.id);

      // Create booking
      const { data: newBooking, error: bookingError } = await supabase
        .from("bookings")
        .insert({
          ride_id: ride.id,
          passenger_id: profile.id,
          seats_booked: bookingForm.seats_booked,
          total_price: totalPrice,
          passenger_notes: bookingForm.passenger_notes,
          preferred_seat: bookingForm.preferred_seat,
          status: "pending",
        })
        .select()
        .single();

      if (bookingError) throw bookingError;

      // Update available seats
      await supabase
        .from("rides")
        .update({
          available_seats: ride.available_seats - bookingForm.seats_booked,
        })
        .eq("id", ride.id);

      // Safety transfer for female passengers
      if (bookingForm.gender === "female") {
        try {
          const { data: transferData } = await supabase.functions.invoke(
            "safety-transfer",
            {
              body: {
                bookingId: newBooking.id,
                passengerGender: bookingForm.gender,
                passengerAge: parseInt(bookingForm.age),
                routeFrom: ride.from_city,
                routeTo: ride.to_city,
                departureDate: ride.departure_date,
                departureTime: ride.departure_time,
                preferredSeat: bookingForm.preferred_seat,
                originalVehicleBrand: ride.vehicle.car_type,
                originalVehicleSegment: ride.vehicle.car_type,
              },
            }
          );

          if (transferData?.transferRequest) {
            setTransferRequest(transferData.transferRequest);
            setShowTransferNotification(true);
          }
        } catch (transferError) {
          console.error("Safety transfer error:", transferError);
        }
      }

      const bookingReference = `RS${newBooking.id
        .substring(0, 8)
        .toUpperCase()}`;

      toast({
        title: "Booking Successful!",
        description: `Your booking for ${bookingForm.seats_booked} seat(s) has been submitted. Ref: ${bookingReference}`,
      });

      // Navigate to bookings or confirmation page
      navigate("/passenger/my-bookings", {
        state: {
          newBooking: {
            id: newBooking.id,
            reference: bookingReference,
          },
        },
      });
    } catch (error) {
      console.error("Error booking ride:", error);
      toast({
        title: "Booking Failed",
        description: "Failed to book the ride. Please try again.",
        variant: "destructive",
      });
    } finally {
      setBookingLoading(false);
    }
  };

  const handleBackToResults = () => {
    navigate(-1); // Go back to previous page (listRides)
  };

  const renderStars = (rating: number, totalRatings: number) => {
    if (totalRatings === 0)
      return <span className="text-xs text-muted-foreground">No ratings</span>;
    return (
      <div className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            className={`h-3 w-3 ${
              star <= rating
                ? "text-yellow-400 fill-yellow-400"
                : "text-gray-300"
            }`}
          />
        ))}
        <span className="text-xs text-muted-foreground ml-1">
          {rating.toFixed(1)} ({totalRatings})
        </span>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background p-4">
        <div className="text-center py-8">
          <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mx-auto mb-4"></div>
          <p>Loading ride details...</p>
        </div>
      </div>
    );
  }

  if (!ride) {
    return (
      <div className="min-h-screen bg-background p-4">
        <div className="text-center py-8">
          <p>Ride not found</p>
          <Button onClick={() => navigate("/ride-search")} className="mt-4">
            Back to Search
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background p-4">
      {/* Header */}
      <div className="flex justify-start items-center mb-6">
        <Button
          variant="outline"
          onClick={handleBackToResults}
          className="flex items-center gap-2"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Results
        </Button>
      </div>

      <div className="max-w-4xl mx-auto space-y-6">
        {/* Ride Details Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Car className="h-5 w-5" />
              Book Your Ride
            </CardTitle>
          </CardHeader>
          <CardContent>
            {/* Ride Summary */}
            <div className="bg-muted/50 rounded-lg p-4 mb-6">
              <div className="flex justify-between items-start mb-4">
                <div className="flex-1">
                  <h3 className="text-xl font-semibold mb-2">
                    {ride.from_city} → {ride.to_city}
                  </h3>
                  <div className="grid md:grid-cols-4 gap-4 text-sm">
                    <div className="flex items-center gap-2">
                      <Calendar className="h-4 w-4 text-muted-foreground" />
                      {new Date(ride.departure_date).toLocaleDateString()}
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4 text-muted-foreground" />
                      {ride.departure_time}
                    </div>
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-muted-foreground" />
                      {ride.pickup_point}
                    </div>
                    <div className="flex items-center gap-2">
                      <Users className="h-4 w-4 text-muted-foreground" />
                      {ride.available_seats} seats available
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-2xl font-bold text-primary">
                    ₹{ride.price_per_seat}
                  </div>
                  <div className="text-sm text-muted-foreground">per seat</div>
                </div>
              </div>

              {/* Driver Info */}
              <div className="border-t pt-4">
                <h4 className="font-semibold mb-2">Driver Information</h4>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                      <span className="font-semibold text-primary">
                        {ride.driver.full_name?.charAt(0) || "U"}
                      </span>
                    </div>
                    <div>
                      <p className="font-medium">{ride.driver.full_name}</p>
                      {renderStars(
                        ride.driver.average_rating,
                        ride.driver.total_ratings
                      )}
                    </div>
                  </div>
                  <div className="text-right text-sm">
                    <p>
                      <span className="text-muted-foreground">Vehicle:</span>{" "}
                      {ride.vehicle.car_model}
                    </p>
                    <p>
                      <span className="text-muted-foreground">Color:</span>{" "}
                      {ride.vehicle.color}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Route Visualization */}
            <div className="mb-6">
              <RouteVisualization
                fromCity={ride.from_city}
                toCity={ride.to_city}
              />
            </div>

            {/* Seat Visualization */}
            <div className="mb-6">
              <SeatVisualization
                totalSeats={ride.vehicle.seat_capacity}
                availableSeats={ride.available_seats}
                vehicleType={ride.vehicle.car_type}
              />
            </div>
          </CardContent>
        </Card>

        {/* Booking Form */}
        <Card>
          <CardHeader>
            <CardTitle>Passenger Details</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {/* Number of Seats */}
              <div>
                <Label htmlFor="seats_booked">Number of Seats *</Label>
                <Input
                  id="seats_booked"
                  type="number"
                  min="1"
                  max={ride.available_seats}
                  value={bookingForm.seats_booked}
                  onChange={(e) =>
                    setBookingForm((prev) => ({
                      ...prev,
                      seats_booked: parseInt(e.target.value) || 1,
                    }))
                  }
                />
                <p className="text-sm text-muted-foreground mt-1">
                  Available: {ride.available_seats} seats
                </p>
              </div>

              {/* Personal Information */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="passenger_name">Full Name *</Label>
                  <Input
                    id="passenger_name"
                    placeholder="Enter full name"
                    value={bookingForm.passenger_name}
                    onChange={(e) =>
                      setBookingForm((prev) => ({
                        ...prev,
                        passenger_name: e.target.value,
                      }))
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="passenger_phone">Phone Number *</Label>
                  <Input
                    id="passenger_phone"
                    placeholder="Enter phone number"
                    value={bookingForm.passenger_phone}
                    onChange={(e) =>
                      setBookingForm((prev) => ({
                        ...prev,
                        passenger_phone: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="passenger_email">Email Address</Label>
                <Input
                  id="passenger_email"
                  type="email"
                  placeholder="Enter email address"
                  value={bookingForm.passenger_email}
                  onChange={(e) =>
                    setBookingForm((prev) => ({
                      ...prev,
                      passenger_email: e.target.value,
                    }))
                  }
                />
              </div>

              {/* Gender and Age */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="gender">Gender *</Label>
                  <Select
                    value={bookingForm.gender}
                    onValueChange={(value) =>
                      setBookingForm((prev) => ({
                        ...prev,
                        gender: value,
                      }))
                    }
                  >
                    <SelectTrigger id="gender">
                      <SelectValue placeholder="Select gender" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="female">Female</SelectItem>
                      <SelectItem value="male">Male</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                      <SelectItem value="prefer_not_to_say">
                        Prefer not to say
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="age">Age *</Label>
                  <Input
                    id="age"
                    type="number"
                    min="18"
                    max="100"
                    placeholder="Enter age"
                    value={bookingForm.age}
                    onChange={(e) =>
                      setBookingForm((prev) => ({
                        ...prev,
                        age: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>

              {/* Emergency Contacts */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="emergency_contact_name">
                    Emergency Contact Name
                  </Label>
                  <Input
                    id="emergency_contact_name"
                    placeholder="Enter contact name"
                    value={bookingForm.emergency_contact_name}
                    onChange={(e) =>
                      setBookingForm((prev) => ({
                        ...prev,
                        emergency_contact_name: e.target.value,
                      }))
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="emergency_contact_phone">
                    Emergency Contact Phone
                  </Label>
                  <Input
                    id="emergency_contact_phone"
                    placeholder="Enter contact phone"
                    value={bookingForm.emergency_contact_phone}
                    onChange={(e) =>
                      setBookingForm((prev) => ({
                        ...prev,
                        emergency_contact_phone: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>

              {/* Seat Preference */}
              <div>
                <Label htmlFor="preferred_seat">
                  Preferred Seat (Optional)
                </Label>
                <Select
                  value={bookingForm.preferred_seat}
                  onValueChange={(value) =>
                    setBookingForm((prev) => ({
                      ...prev,
                      preferred_seat: value,
                    }))
                  }
                >
                  <SelectTrigger id="preferred_seat">
                    <SelectValue placeholder="Select preferred seat" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="front">Front Seat</SelectItem>
                    <SelectItem value="window">Window Seat</SelectItem>
                    <SelectItem value="middle">Middle Seat</SelectItem>
                    <SelectItem value="any">Any Seat</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Additional Notes */}
              <div>
                <Label htmlFor="passenger_notes">
                  Additional Notes (Optional)
                </Label>
                <Textarea
                  id="passenger_notes"
                  placeholder="Any special requests or additional information..."
                  value={bookingForm.passenger_notes}
                  onChange={(e) =>
                    setBookingForm((prev) => ({
                      ...prev,
                      passenger_notes: e.target.value,
                    }))
                  }
                />
              </div>

              {/* Driver's Notes */}
              {ride.notes && (
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <h4 className="font-semibold text-blue-900 mb-2">
                    Driver's Note
                  </h4>
                  <p className="text-sm text-blue-800">{ride.notes}</p>
                </div>
              )}

              {/* Price Summary */}
              <div className="bg-primary/10 rounded-lg p-4">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-sm">Price per seat:</span>
                  <span className="text-sm">₹{ride.price_per_seat}</span>
                </div>
                <div className="flex justify-between items-center mb-2">
                  <span className="text-sm">Number of seats:</span>
                  <span className="text-sm">{bookingForm.seats_booked}</span>
                </div>
                <div className="border-t pt-2 flex justify-between items-center">
                  <span className="font-semibold">Total Price:</span>
                  <span className="text-2xl font-bold text-primary">
                    ₹
                    {(ride.price_per_seat * bookingForm.seats_booked).toFixed(
                      2
                    )}
                  </span>
                </div>
              </div>

              {/* Safety Notice */}
              {bookingForm.gender === "female" && (
                <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <Shield className="h-4 w-4 text-green-600" />
                    <h4 className="font-semibold text-green-900">
                      Safety Feature
                    </h4>
                  </div>
                  <p className="text-sm text-green-800">
                    Our safety system will automatically check for safer ride
                    options and may suggest transfers to ensure your security
                    and comfort.
                  </p>
                </div>
              )}

              {/* Booking Actions */}
              <div className="flex gap-4 pt-4">
                <Button
                  variant="outline"
                  onClick={handleBackToResults}
                  disabled={bookingLoading}
                  className="flex-1"
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleBookRide}
                  disabled={
                    bookingLoading ||
                    !bookingForm.passenger_name ||
                    !bookingForm.passenger_phone ||
                    !bookingForm.gender ||
                    !bookingForm.age ||
                    bookingForm.seats_booked > ride.available_seats
                  }
                  className="flex-1"
                >
                  {bookingLoading ? (
                    <>
                      <div className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full mr-2"></div>
                      Booking...
                    </>
                  ) : (
                    <>
                      <CheckCircle className="h-4 w-4 mr-2" />
                      Confirm Booking
                    </>
                  )}
                </Button>
              </div>

              {/* Terms and Conditions */}
              <div className="text-xs text-muted-foreground text-center pt-4 border-t">
                <p>
                  By clicking "Confirm Booking", you agree to our{" "}
                  <button className="text-primary hover:underline">
                    Terms of Service
                  </button>{" "}
                  and{" "}
                  <button className="text-primary hover:underline">
                    Privacy Policy
                  </button>
                  . Your booking will be confirmed once the driver accepts your
                  request.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Contact Driver Card */}
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="font-semibold">Need to contact the driver?</h4>
                <p className="text-sm text-muted-foreground">
                  You can call them directly before booking
                </p>
              </div>
              <Button
                variant="outline"
                onClick={() => {
                  if (ride.driver.phone) {
                    window.open(`tel:${ride.driver.phone}`);
                  } else {
                    toast({
                      title: "Contact Unavailable",
                      description:
                        "Driver contact information is not available.",
                      variant: "destructive",
                    });
                  }
                }}
              >
                <Phone className="h-4 w-4 mr-2" />
                Call Driver
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Safety Transfer Notification */}
      {showTransferNotification && transferRequest && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <Card className="max-w-md w-full">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-5 w-5 text-green-600" />
                Safety Transfer Available
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm mb-4">
                We found a safer ride option for you. Would you like to transfer
                to this ride?
              </p>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    setShowTransferNotification(false);
                    setTransferRequest(null);
                  }}
                  className="flex-1"
                >
                  Decline
                </Button>
                <Button
                  onClick={() => {
                    setShowTransferNotification(false);
                    setTransferRequest(null);
                    // Handle transfer acceptance logic here
                    toast({
                      title: "Transfer Accepted",
                      description:
                        "You will be transferred to the safer ride option.",
                    });
                  }}
                  className="flex-1"
                >
                  Accept Transfer
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
};

export default RideBooking;
