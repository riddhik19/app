import React, { useState } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Search,
  Shield,
  MapPin,
  Calendar as CalendarIconLucide,
  Users,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useNavigate } from "react-router-dom";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { CalendarIcon } from "lucide-react";
import { format } from "date-fns";
import { CitySearch } from "@/components/ui/city-search";
import { validateSearchParams } from "@/utils/fetchRides";

interface SearchForm {
  from_city: string;
  to_city: string;
  date: string;
}

const RideSearchBooking: React.FC = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined);
  const [searchForm, setSearchForm] = useState<SearchForm>({
    from_city: "",
    to_city: "",
    date: "",
  });

  const handleSearch = async () => {
    // Validate that we have at least one city
    if (!searchForm.from_city && !searchForm.to_city) {
      toast({
        title: "Search Required",
        description: "Please enter at least departure or destination city to search for rides",
        variant: "destructive",
      });
      return;
    }

    // Validate search parameters using the utility function
    const validationErrors = validateSearchParams({
      from_city: searchForm.from_city || undefined,
      to_city: searchForm.to_city || undefined,
      departure_date: searchForm.date || undefined,
    });

    if (validationErrors.length > 0) {
      toast({
        title: "Invalid Search Parameters",
        description: validationErrors[0],
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    
    try {
      // Create URL parameters for the search
      const searchParams = new URLSearchParams();
      
      if (searchForm.from_city) {
        searchParams.append('from_city', searchForm.from_city);
      }
      if (searchForm.to_city) {
        searchParams.append('to_city', searchForm.to_city);
      }
      if (searchForm.date) {
        searchParams.append('date', searchForm.date);
      }

      // Navigate to list rides with search parameters
      navigate(`/passenger/list-rides?${searchParams.toString()}`);
      
    } catch (error) {
      console.error("Error preparing search:", error);
      toast({
        title: "Search Error",
        description: "Failed to prepare search. Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleQuickSearch = (fromCity: string, toCity: string) => {
    setSearchForm(prev => ({
      ...prev,
      from_city: fromCity,
      to_city: toCity,
    }));
  };

  const popularRoutes = [
    { from: "Mumbai", to: "Pune" },
    { from: "Delhi", to: "Gurgaon" },
    { from: "Bangalore", to: "Chennai" },
    { from: "Hyderabad", to: "Vijayawada" },
    { from: "Kolkata", to: "Durgapur" },
    { from: "Ahmedabad", to: "Vadodara" },
  ];

  return (
    <div className="min-h-screen bg-background">
      {/* Hero Section */}
      <div className="bg-gradient-to-br from-primary/10 via-primary/5 to-background">
        <div className="container mx-auto px-4 py-12">


          {/* Main Header */}
          <div className="text-center mb-8">
            <h1 className="text-4xl font-bold mb-4">Find Your Perfect Ride</h1>
            <p className="text-lg text-muted-foreground mb-2">
              Safe, affordable, and convenient ridesharing
            </p>
            <p className="text-sm text-muted-foreground">
              Connect with verified drivers and travel with confidence
            </p>
          </div>

          {/* Search Card */}
          <Card className="max-w-4xl mx-auto shadow-lg">
            <CardHeader>
              <CardTitle className="flex items-center text-2xl">
                <Search className="mr-3 h-6 w-6" /> Search Rides
              </CardTitle>
              <p className="text-muted-foreground">
                Enter your travel details to find available rides
              </p>
            </CardHeader>
            <CardContent>
              <div className="grid md:grid-cols-3 gap-6">
                {/* From City */}
                <div className="space-y-2">
                  <Label htmlFor="from_city" className="flex items-center gap-2">
                    <MapPin className="h-4 w-4" />
                    From
                  </Label>
                  <CitySearch
                    placeholder="Departure city"
                    value={searchForm.from_city}
                    onValueChange={(value) =>
                      setSearchForm((prev) => ({
                        ...prev,
                        from_city: value,
                      }))
                    }
                  />
                </div>

                {/* To City */}
                <div className="space-y-2">
                  <Label htmlFor="to_city" className="flex items-center gap-2">
                    <MapPin className="h-4 w-4" />
                    To
                  </Label>
                  <CitySearch
                    placeholder="Destination city"
                    value={searchForm.to_city}
                    onValueChange={(value) =>
                      setSearchForm((prev) => ({
                        ...prev,
                        to_city: value,
                      }))
                    }
                  />
                </div>

                {/* Date */}
                <div className="space-y-2">
                  <Label htmlFor="date" className="flex items-center gap-2">
                    <CalendarIconLucide className="h-4 w-4" />
                    Date
                  </Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className="w-full justify-start text-left font-normal"
                      >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {selectedDate ? format(selectedDate, "PPP") : "Select date"}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <CalendarComponent
                        mode="single"
                        selected={selectedDate}
                        onSelect={(date) => {
                          setSelectedDate(date);
                          setSearchForm((prev) => ({
                            ...prev,
                            date: date ? format(date, "yyyy-MM-dd") : "",
                          }));
                        }}
                        disabled={(date) => date < new Date()}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </div>
              </div>

              {/* Search Button */}
              <div className="mt-8">
                <Button
                  onClick={handleSearch}
                  disabled={loading}
                  className="w-full md:w-auto text-lg px-8 py-6"
                  size="lg"
                >
                  <Search className="mr-2 h-5 w-5" />
                  {loading ? "Searching..." : "Search Rides"}
                </Button>
              </div>

              {/* Search Tips */}
              <div className="mt-6 p-4 bg-muted/50 rounded-lg">
                <h4 className="font-semibold mb-2">Search Tips:</h4>
                <ul className="text-sm text-muted-foreground space-y-1">
                  <li>• Enter at least departure OR destination city</li>
                  <li>• Select a date for more accurate results</li>
                  <li>• Try nearby cities if no rides are found</li>
                </ul>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Popular Routes Section */}
      <div className="container mx-auto px-4 py-12">
        <Card>
          <CardHeader>
            <CardTitle>Popular Routes</CardTitle>
            <p className="text-muted-foreground">
              Quick search for frequently traveled routes
            </p>
          </CardHeader>
          <CardContent>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {popularRoutes.map((route, index) => (
                <Button
                  key={index}
                  variant="outline"
                  className="justify-between h-auto p-4"
                  onClick={() => handleQuickSearch(route.from, route.to)}
                >
                  <div className="text-left">
                    <p className="font-medium">{route.from} → {route.to}</p>
                    <p className="text-xs text-muted-foreground">Popular route</p>
                  </div>
                  <Search className="h-4 w-4" />
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Features Section */}
      <div className="bg-muted/30">
        <div className="container mx-auto px-4 py-12">
          <div className="text-center mb-8">
            <h2 className="text-3xl font-bold mb-4">Why Choose Our Rideshare?</h2>
            <p className="text-muted-foreground">
              Safe, reliable, and affordable travel for everyone
            </p>
          </div>
          
          <div className="grid md:grid-cols-3 gap-8">
            <Card className="text-center">
              <CardContent className="p-6">
                <Shield className="h-12 w-12 mx-auto mb-4 text-primary" />
                <h3 className="text-xl font-semibold mb-2">Safety First</h3>
                <p className="text-muted-foreground">
                  Verified drivers, GPS tracking, and emergency features for your security
                </p>
              </CardContent>
            </Card>
            
            <Card className="text-center">
              <CardContent className="p-6">
                <Users className="h-12 w-12 mx-auto mb-4 text-primary" />
                <h3 className="text-xl font-semibold mb-2">Trusted Community</h3>
                <p className="text-muted-foreground">
                  Join thousands of verified travelers and build lasting connections
                </p>
              </CardContent>
            </Card>
            
            <Card className="text-center">
              <CardContent className="p-6">
                <MapPin className="h-12 w-12 mx-auto mb-4 text-primary" />
                <h3 className="text-xl font-semibold mb-2">Convenient Routes</h3>
                <p className="text-muted-foreground">
                  Find rides to popular destinations with flexible pickup points
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* Call to Action */}
      <div className="container mx-auto px-4 py-12 text-center">
        <h2 className="text-2xl font-bold mb-4">Ready to Start Your Journey?</h2>
        <p className="text-muted-foreground mb-6">
          Search for rides now and connect with fellow travelers
        </p>
        <Button 
          onClick={() => document.querySelector('input')?.focus()} 
          size="lg"
          className="px-8"
        >
          Start Searching
        </Button>
      </div>
    </div>
  );
};

export default RideSearchBooking;