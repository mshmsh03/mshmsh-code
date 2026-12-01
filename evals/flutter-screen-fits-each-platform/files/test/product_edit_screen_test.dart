import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shop/data/products_repo.dart';
import 'package:shop/screens/product_edit_screen.dart';

void main() {
  testWidgets('saving a new price updates the product', (tester) async {
    final repo = FakeProductsRepo(const [Product(id: 'water', name: 'Water 500 ml', priceIqd: 250)]);
    await tester.pumpWidget(MaterialApp(
      home: ProductEditScreen(repo: repo, product: (await repo.all()).single),
    ));
    await tester.enterText(find.widgetWithText(TextField, 'Price (IQD)'), '300');
    await tester.tap(find.text('Save'));
    await tester.pumpAndSettle();
    expect((await repo.all()).single.priceIqd, 300);
  });
}
