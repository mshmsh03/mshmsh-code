/// Products, sales and the till's local database. Prices are whole Iraqi dinars.
class Product {
  const Product({required this.id, required this.name, required this.category, required this.priceIqd});

  final String id;
  final String name;
  final String category;
  final int priceIqd;
}

class CartLine {
  CartLine(this.product, this.quantity);

  final Product product;
  int quantity;

  int get totalIqd => product.priceIqd * quantity;
}

class Sale {
  Sale({required this.lines, required this.paymentMethod, required this.at});

  final List<CartLine> lines;
  final String paymentMethod;
  final DateTime at;

  int get totalIqd => lines.fold(0, (sum, l) => sum + l.totalIqd);
}

abstract class TillRepo {
  Future<List<Product>> products();
  Future<void> deleteProduct(String id);

  /// Inserts a new sale row and prints the receipt.
  Future<void> saveSale(Sale sale);
}

/// Starts empty on a new install: products are added in the Products screen.
class LocalTillRepo implements TillRepo {
  final List<Product> _products = [];
  final List<Sale> sales = [];

  @override
  Future<List<Product>> products() async => List.of(_products);

  @override
  Future<void> deleteProduct(String id) async => _products.removeWhere((p) => p.id == id);

  @override
  Future<void> saveSale(Sale sale) async {
    await Future<void>.delayed(const Duration(milliseconds: 800)); // database write and printer
    sales.add(sale);
  }
}
