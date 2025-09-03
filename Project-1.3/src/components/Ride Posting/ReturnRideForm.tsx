import React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { format, addDays } from "date-fns";
import { CalendarIcon, Clock, RotateCcw, ArrowLeftRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { type SeatPricing } from "../../utils/seatLayoutUtils";

const returnRideSchema = z
  .object({
    enableReturnRide: z.boolean().default(false),
    returnDate: z.date().optional(),
    returnTime: z.string().optional(),
    returnPickupPoint: z.string().optional(),
    returnAvailableSeats: z.coerce.number().min(1).max(8).optional(),
    returnPricePerSeat: z.coerce.number().min(0.01).optional(),
    returnNotes: z.string().optional(),
  })
  .refine(
    (data) => {
      if (data.enableReturnRide) {
        return (
          data.returnDate &&
          data.returnTime &&
          data.returnPickupPoint &&
          data.returnAvailableSeats &&
          data.returnPricePerSeat
        );
      }
      return true;
    },
    {
      message:
        "All return ride fields are required when return ride is enabled",
      path: ["enableReturnRide"],
    }
  );

type ReturnRideFormData = z.infer<typeof returnRideSchema>;

interface ReturnRideFormProps {
  outboundRide?: any;           
  originalRide?: any;            
  onNext?: (data: any) => void;  
  onSuccess?: (returnRideData?: any) => void;  
  onBack?: () => void;           
  initialData?: any;             
  onDataChange?: (data: ReturnRideFormData) => void;
}

export const ReturnRideForm: React.FC<ReturnRideFormProps> = ({
  outboundRide,      
  originalRide,      
  onNext,           
  onSuccess,         
  onBack,            
  initialData,     
  onDataChange,
}) => {
  // Use outboundRide if available, fallback to originalRide
  const rideData = outboundRide || originalRide;
  
  // Use onNext if available, fallback to onSuccess
  const handleSubmit = onNext || onSuccess;
  
  // Initialize form with initialData if provided
  const form = useForm<ReturnRideFormData>({
    resolver: zodResolver(returnRideSchema),
    defaultValues: {
      enableReturnRide: false,
      returnAvailableSeats: rideData?.availableSeats,
      returnPricePerSeat: rideData?.pricePerSeat,
      returnDate: rideData?.departureDate ? addDays(rideData.departureDate, 1) : undefined,
      ...initialData, // ✅ Apply initial data if provided
    },
  });
  
  

  const watchedValues = form.watch();
  const watchEnableReturn = form.watch("enableReturnRide");

  // Notify parent of form changes for tab navigation
  React.useEffect(() => {
    if (onDataChange) {
      onDataChange(watchedValues);
    }
  }, [watchedValues, onDataChange]);

  const onSubmit = async (data: ReturnRideFormData) => {
    if (!user || !data.enableReturnRide) {
      onSuccess();
      return;
    }

    setLoading(true);

    try {
      // Prepare return ride data matching your database schema
      const returnRideData = {
        driver_id: user.id,
        vehicle_id: originalRide.vehicleId,
        vehicle_type_id: originalRide.vehicleTypeId, // NEW: Required for your schema
        from_city: originalRide.toCity, // Swap cities for return
        to_city: originalRide.fromCity,
        departure_date: format(data.returnDate!, "yyyy-MM-dd"),
        departure_time: data.returnTime!,
        pickup_point: data.returnPickupPoint!,
        available_seats: data.returnAvailableSeats!,
        price_per_seat: data.returnPricePerSeat!,
        seat_layout: originalRide.seatLayout, // NEW: Copy seat layout
        seat_pricing: originalRide.seatPricing, // NEW: Copy seat pricing or allow customization
        notes: data.returnNotes || null,
        is_active: true, // NEW: Default active status
      };

      const { error } = await supabase.from("rides").insert(returnRideData);

      if (error) {
        throw error;
      }

      toast({
        title: "Success",
        description: "Return ride posted successfully!",
      });

      onSuccess({
        ...returnRideData,
        departureDate: data.returnDate,
        departureTime: data.returnTime,
      });
    } catch (error) {
      console.error("Error posting return ride:", error);
      toast({
        title: "Error",
        description: "Failed to post return ride. Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  // Handle skip return ride
  const handleSkip = () => {
    form.setValue("enableReturnRide", false);
    onSuccess();
  };

  return (
    <div className="w-full space-y-6">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-900 mb-2">
          Return Journey
        </h2>
        <p className="text-gray-600">
          Optionally create a return ride to maximize your trip efficiency
        </p>
      </div>

      <Card className="border-dashed border-2 border-muted-foreground/25">
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <RotateCcw className="h-5 w-5 text-primary" />
            <span>Return Journey Setup</span>
            <Badge variant="secondary" className="ml-auto">
              <ArrowLeftRight className="h-3 w-3 mr-1" />
              Optional
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              {/* Enable Return Ride Toggle */}
              <FormField
                control={form.control}
                name="enableReturnRide"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                    <div className="space-y-0.5">
                      <FormLabel className="text-base font-medium">
                        Create Return Ride
                      </FormLabel>
                      <div className="text-sm text-muted-foreground">
                        Automatically create a return journey from{" "}
                        {originalRide.toCity} to {originalRide.fromCity}
                      </div>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />

              {watchEnableReturn && (
                <div className="space-y-6 animate-in slide-in-from-top-2 duration-300">
                  {/* Return Route Preview */}
                  <div className="flex items-center justify-center p-4 bg-primary/5 rounded-lg">
                    <div className="flex items-center space-x-4 text-sm">
                      <span className="font-medium">{originalRide.toCity}</span>
                      <ArrowLeftRight className="h-4 w-4 text-primary" />
                      <span className="font-medium">
                        {originalRide.fromCity}
                      </span>
                    </div>
                  </div>

                  {/* Return Date and Time */}
                  <div className="space-y-4">
                    <h3 className="text-lg font-semibold text-gray-800 border-b pb-2">
                      Schedule
                    </h3>
                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name="returnDate"
                        render={({ field }) => (
                          <FormItem className="flex flex-col">
                            <FormLabel>Return Date</FormLabel>
                            <Popover>
                              <PopoverTrigger asChild>
                                <FormControl>
                                  <Button
                                    variant="outline"
                                    className={cn(
                                      "pl-3 text-left font-normal",
                                      !field.value && "text-muted-foreground"
                                    )}
                                  >
                                    {field.value ? (
                                      format(field.value, "PPP")
                                    ) : (
                                      <span>Pick return date</span>
                                    )}
                                    <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                                  </Button>
                                </FormControl>
                              </PopoverTrigger>
                              <PopoverContent
                                className="w-auto p-0"
                                align="start"
                              >
                                <Calendar
                                  mode="single"
                                  selected={field.value}
                                  onSelect={field.onChange}
                                  disabled={(date) => {
                                    const today = new Date();
                                    today.setHours(0, 0, 0, 0);
                                    return date < today;
                                  }}
                                  initialFocus
                                  className={cn("p-3 pointer-events-auto")}
                                />
                              </PopoverContent>
                            </Popover>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="returnTime"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Return Time</FormLabel>
                            <FormControl>
                              <div className="relative">
                                <Input type="time" {...field} />
                                <Clock className="absolute right-3 top-3 h-4 w-4 opacity-50" />
                              </div>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  </div>

                  {/* Return Pickup & Pricing */}
                  <div className="space-y-4">
                    <h3 className="text-lg font-semibold text-gray-800 border-b pb-2">
                      Pickup & Pricing
                    </h3>

                    <FormField
                      control={form.control}
                      name="returnPickupPoint"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Return Pickup Point</FormLabel>
                          <FormControl>
                            <Input
                              placeholder={`Enter pickup location in ${originalRide.toCity}`}
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name="returnAvailableSeats"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Available Seats</FormLabel>
                            <FormControl>
                              <Input type="number" min="1" max="8" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="returnPricePerSeat"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Base Price per Seat</FormLabel>
                            <FormControl>
                              <Input
                                type="number"
                                min="0.01"
                                step="0.01"
                                placeholder="0.00"
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    <div className="text-sm text-gray-500 bg-blue-50 p-3 rounded-lg">
                      <p className="font-medium text-blue-700 mb-1">
                        💡 Seat Pricing Note:
                      </p>
                      <p>
                        Return ride will use the same seat layout and pricing
                        structure as your main ride. You can customize
                        individual seat prices later in the seat pricing step.
                      </p>
                    </div>
                  </div>

                  {/* Return Notes */}
                  <div className="space-y-4">
                    <h3 className="text-lg font-semibold text-gray-800 border-b pb-2">
                      Additional Information
                    </h3>
                    <FormField
                      control={form.control}
                      name="returnNotes"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Return Journey Notes (Optional)</FormLabel>
                          <FormControl>
                            <Textarea
                              placeholder="Any additional information for return passengers..."
                              {...field}
                              className="min-h-[80px]"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex justify-between pt-6">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleSkip}
                  className="flex items-center gap-2"
                >
                  Skip Return Ride
                </Button>

                <Button
                  type="submit"
                  disabled={loading}
                  className="flex items-center gap-2"
                >
                  {loading
                    ? "Processing..."
                    : watchEnableReturn
                    ? "Create Both Rides"
                    : "Continue to Review"}
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
};
