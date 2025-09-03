import React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { format } from "date-fns";
import { CalendarIcon, Clock } from "lucide-react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { AddVehicleForm } from "../AddVehicleForm";
import { CitySearch } from "@/components/ui/city-search";

const rideDetailsSchema = z.object({
  fromCity: z.string().min(1, "From city is required"),
  toCity: z.string().min(1, "To city is required"),
  departureDate: z.date({
    required_error: "Departure date is required",
  }),
  departureTime: z.string().min(1, "Departure time is required"),
  pickupPoint: z.string().min(1, "Pickup point is required"),
  availableSeats: z.coerce
    .number()
    .min(1, "Must have at least 1 seat")
    .max(8, "Maximum 8 seats"),
  pricePerSeat: z.coerce.number().min(0.01, "Price must be greater than 0"),
  vehicleId: z.string().min(1, "Please select a vehicle"),
  notes: z.string().optional(),
});

export type RideDetailsFormData = z.infer<typeof rideDetailsSchema>;

interface RideDetailsProps {
  onDataChange?: (data: RideDetailsFormData) => void;
  onNext?: (data: RideDetailsFormData) => void;
  initialData?: Partial<RideDetailsFormData>;
  editData?: any;
  readOnly?: boolean;
}

export const RideDetails: React.FC<RideDetailsProps> = ({
  onDataChange,
  onNext,
  initialData,
  editData,
  readOnly = false,
}) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [vehicles, setVehicles] = React.useState<any[]>([]);
  const [isAddVehicleOpen, setIsAddVehicleOpen] = React.useState(false);

  const form = useForm<RideDetailsFormData>({
    resolver: zodResolver(rideDetailsSchema),
    defaultValues: {
      fromCity: editData?.from_city || initialData?.fromCity || "",
      toCity: editData?.to_city || initialData?.toCity || "",
      departureDate: editData?.departure_date
        ? new Date(editData.departure_date)
        : initialData?.departureDate || undefined,
      departureTime:
        editData?.departure_time || initialData?.departureTime || "",
      pickupPoint: editData?.pickup_point || initialData?.pickupPoint || "",
      availableSeats:
        editData?.available_seats || initialData?.availableSeats || 1,
      pricePerSeat: editData?.price_per_seat || initialData?.pricePerSeat || 0,
      vehicleId: editData?.vehicle_id || initialData?.vehicleId || "",
      notes: editData?.notes || initialData?.notes || "",
    },
  });

  // Watch form values for real-time updates
  const watchedValues = form.watch();

  React.useEffect(() => {
    const fetchVehicles = async () => {
      if (!user) return;

      const { data, error } = await supabase
        .from("vehicles")
        .select("*")
        .eq("driver_id", user.id);

      if (error) {
        console.error("Error fetching vehicles:", error);
        toast({
          title: "Error",
          description: "Failed to load vehicles",
          variant: "destructive",
        });
        return;
      }

      setVehicles(data || []);
    };

    fetchVehicles();
  }, [user, toast]);

  // Call onDataChange whenever form values change
  React.useEffect(() => {
    if (onDataChange && form.formState.isValid) {
      onDataChange(watchedValues);
    }
  }, [watchedValues, onDataChange, form.formState.isValid]);

  const handleVehicleAdded = () => {
    setIsAddVehicleOpen(false);
    // Refetch vehicles
    if (user) {
      supabase
        .from("vehicles")
        .select("*")
        .eq("driver_id", user.id)
        .then(({ data }) => {
          setVehicles(data || []);
        });
    }
  };

  const handleNext = () => {
    form.handleSubmit((data) => {
      if (onNext) {
        onNext(data);
      }
    })();
  };

  const isFormValid =
    form.formState.isValid && watchedValues.fromCity && watchedValues.toCity;

  return (
    <div className="w-full space-y-6">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Ride Details</h2>
        <p className="text-gray-600">
          Enter the basic information about your ride
        </p>
      </div>

      <Form {...form}>
        <div className="space-y-6">
          {/* Route Section */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-gray-800 border-b pb-2">
              Route Information
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="fromCity"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>From City</FormLabel>
                    <FormControl>
                      <CitySearch
                        placeholder="Search departure city..."
                        value={field.value}
                        onValueChange={field.onChange}
                        disabled={readOnly}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="toCity"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>To City</FormLabel>
                    <FormControl>
                      <CitySearch
                        placeholder="Search destination city..."
                        value={field.value}
                        onValueChange={field.onChange}
                        disabled={readOnly}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </div>

          {/* Schedule Section */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-gray-800 border-b pb-2">
              Schedule
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="departureDate"
                render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel>Departure Date</FormLabel>
                    <Popover>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button
                            variant="outline"
                            disabled={readOnly}
                            className={cn(
                              "pl-3 text-left font-normal w-full",
                              !field.value && "text-muted-foreground"
                            )}
                          >
                            {field.value ? (
                              format(field.value, "PPP")
                            ) : (
                              <span>Pick a date</span>
                            )}
                            <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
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
                name="departureTime"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Departure Time</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <Input
                          type="time"
                          {...field}
                          className="w-full"
                          disabled={readOnly}
                        />
                        <Clock className="absolute right-3 top-3 h-4 w-4 opacity-50" />
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </div>

          {/* Pickup & Vehicle Section */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-gray-800 border-b pb-2">
              Pickup & Vehicle
            </h3>

            <FormField
              control={form.control}
              name="pickupPoint"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Pickup Point</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="Enter pickup location"
                      {...field}
                      className="w-full"
                      disabled={readOnly}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="vehicleId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Vehicle</FormLabel>
                  <div className="space-y-2">
                    <Select
                      onValueChange={field.onChange}
                      defaultValue={field.value}
                      disabled={readOnly}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Select vehicle" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {vehicles.map((vehicle) => (
                          <SelectItem key={vehicle.id} value={vehicle.id}>
                            {vehicle.car_model} ({vehicle.license_plate})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {vehicles.length === 0 && !readOnly && (
                      <Dialog
                        open={isAddVehicleOpen}
                        onOpenChange={setIsAddVehicleOpen}
                      >
                        <DialogTrigger asChild>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="w-full"
                          >
                            Add Vehicle First
                          </Button>
                        </DialogTrigger>
                        <DialogContent>
                          <DialogHeader>
                            <DialogTitle>Add Vehicle</DialogTitle>
                            <DialogDescription>
                              Add a vehicle to post rides
                            </DialogDescription>
                          </DialogHeader>
                          <AddVehicleForm onSuccess={handleVehicleAdded} />
                        </DialogContent>
                      </Dialog>
                    )}
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          {/* Pricing & Capacity Section */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-gray-800 border-b pb-2">
              Pricing & Capacity
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="availableSeats"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Available Seats</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        min="1"
                        max="8"
                        {...field}
                        className="w-full"
                        disabled={readOnly}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="pricePerSeat"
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
                        className="w-full"
                        disabled={readOnly}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            {!readOnly && (
              <p className="text-sm text-gray-500">
                * You'll be able to set individual seat prices in the next step
              </p>
            )}
          </div>

          {/* Additional Information */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-gray-800 border-b pb-2">
              Additional Information
            </h3>
            <FormField
              control={form.control}
              name="notes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Notes (Optional)</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Any additional information for passengers..."
                      {...field}
                      className="w-full min-h-[100px]"
                      disabled={readOnly}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          {/* Action Buttons */}
          {!readOnly && onNext && (
            <div className="flex justify-end pt-6">
              <Button
                type="button"
                onClick={handleNext}
                disabled={!isFormValid}
                className="px-8"
              >
                Next: Route Visualization
              </Button>
            </div>
          )}
        </div>
      </Form>
    </div>
  );
};

export default RideDetails;
