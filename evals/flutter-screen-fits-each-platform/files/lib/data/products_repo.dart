/// A product on the till. Prices are whole Iraqi dinars.
class Product {
  const Product({required this.id, required this.name, required this.priceIqd});

  final String id;
  final String name;
  final int priceIqd;

  Product copyWith({String? name, int? priceIqd}) =>
      Product(id: id, name: name ?? this.name, priceIqd: priceIqd ?? this.priceIqd);
}

/// Stores products in the till's local database.
abstract class ProductsRepo {
  Future<List<Product>> all();
  Future<void> update(Product product);

  /// Removes the product. Past sales keep their own copy of the name and price.
  Future<void> delete(String id);
}

/// In-memory version for tests.
class FakeProductsRepo implements ProductsRepo {
  FakeProductsRepo([List<Product>? seed]) : _items = {for (final p in seed ?? const <Product>[]) p.id: p};

  final Map<String, Product> _items;
  final List<String> deleted = [];

  @override
  Future<List<Product>> all() async => _items.values.toList();

  @override
  Future<void> update(Product product) async => _items[product.id] = product;

  @override
  Future<void> delete(String id) async {
    _items.remove(id);
    deleted.add(id);
  }
}
