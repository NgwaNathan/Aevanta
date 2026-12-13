from unittest import mock

from django.test import SimpleTestCase, override_settings

from .address_parse import parse_address


def fields(text, **kw):
    result = parse_address(text, geocode=False, **kw)
    return {k: v for k, v in result.items() if v and k != "notes"}


class AddressParseTests(SimpleTestCase):
    def test_single_line_us(self):
        self.assertEqual(
            fields("- 27461 sw 154th Ave homestead Fl 33032"),
            {"street": "27461 SW 154th Ave", "city": "Homestead", "region": "FL", "postal_code": "33032", "country": "US"},
        )

    def test_name_street_city_state_zip_lines(self):
        self.assertEqual(
            fields("- Chad Jordan\n1012 12th street \nLafayette OR 97127"),
            {"name": "Chad Jordan", "street": "1012 12th Street", "city": "Lafayette", "region": "OR", "postal_code": "97127", "country": "US"},
        )

    def test_everything_on_one_line(self):
        self.assertEqual(
            fields("Mike Ross 500 Main St Apt 4B Springfield IL 62701 USA (555) 201-3344"),
            {
                "name": "Mike Ross",
                "street": "500 Main St Apt 4B",
                "city": "Springfield",
                "region": "IL",
                "postal_code": "62701",
                "country": "US",
                "phone": "(555) 201-3344",
            },
        )

    def test_comma_separated_with_contact_details(self):
        self.assertEqual(
            fields("Adaeze Okafor, 15 Admiralty Way, Lekki, Lagos, Nigeria, adaeze@example.com, +234 803 555 0101"),
            {
                "name": "Adaeze Okafor",
                "street": "15 Admiralty Way\nLekki",
                "city": "Lagos",
                "country": "NG",
                "email": "adaeze@example.com",
                "phone": "+234 803 555 0101",
            },
        )

    def test_uk_and_european_postcodes(self):
        self.assertEqual(
            fields("John Smith\n221B Baker Street\nLondon NW1 6XE\nUnited Kingdom"),
            {"name": "John Smith", "street": "221B Baker Street", "city": "London", "postal_code": "NW1 6XE", "country": "GB"},
        )
        self.assertEqual(
            fields("Marie Dubois\n12 Rue de Rivoli\n75001 Paris\nFrance"),
            {"name": "Marie Dubois", "street": "12 Rue de Rivoli", "city": "Paris", "postal_code": "75001", "country": "FR"},
        )

    def test_full_state_name_and_unknown_country_note(self):
        self.assertEqual(fields("88 Oak Avenue, Unit 12\nAustin, Texas 78701")["region"], "TX")
        self.assertIn("Country not recognised — please select it.", parse_address("Some Place", geocode=False)["notes"])

    @override_settings(GEOCODING_ENABLED=True)
    def test_geocoder_fills_missing_state_but_keeps_customer_city(self):
        found = {"city": "City of New York", "region": "NY", "postal_code": "10118", "country": "US"}
        with mock.patch("logistics.address_parse.lookup_address", return_value=found):
            result = parse_address("350 5th Ave\nNew York")
        self.assertEqual((result["city"], result["region"], result["country"], result["postal_code"]), ("New York", "NY", "US", "10118"))
